import Queue from 'bull';
import Redis from 'ioredis';

import { nconf } from '../config.js';
import { getLogger } from '@sitespeed.io/log';
import { cancelTest } from '../cancel.js';

const logger = getLogger('sitespeedio.testrunner');

const delay = ms => new Promise(response => setTimeout(response, ms));

class QueueHandler {
  redis;
  queues = {};
  stopping = false;

  async start(serverConfig) {
    const port = nconf.get('redis:port') ?? 6379;
    const host = nconf.get('redis:host') ?? '127.0.0.1';
    const password = nconf.get('redis:password');

    logger.info(
      `Trying to connect to Redis using host ${host} and port ${port}`
    );

    if (!password) {
      logger.info('No queue password is setup');
    }

    this.redis = new Redis({
      port,
      host,
      password,
      tls: nconf.get('redis:tls') ? { servername: host } : undefined,
      retryStrategy: times => {
        const delay = Math.min(times * 500, 3000);
        logger.info(`Retry MAIN attempt ${times}: Retrying in ${delay} ms`);
        return delay;
      },
      reconnectOnError: error => {
        logger.error(`Reconnect on error: ${error.message}`);
        // Decide whether to reconnect based on error message content
        if (error.message.includes('ECONNRESET')) {
          logger.info('Reconnecting again, got a ECONNRESET');
          return true;
        }
        return false;
      }
    });

    // Let listen on messages from the server
    this.redis.subscribe('server', error => {
      if (error) {
        logger.error('Failed to subscribe: %s', error.message);
      } else {
        logger.info('Listen on the server channel for server updates');
      }
    });

    this.redis.on('error', error => {
      logger.error('Error in KeyDB/Redis connection %s', error);
    });

    // Lets tell the world (or the testsrunners queue) that we are live
    const testRunnersQueue = await this.getQueue('testrunners');
    testRunnersQueue.add({ type: 'start', serverConfig: serverConfig });

    // An admin cancels a running test. Every testrunner gets the message.
    this.redis.on('message', async (channel, message) => {
      if (channel !== 'server' || !message.startsWith('cancel ')) {
        return;
      }
      const id = message.slice('cancel '.length);
      if (await cancelTest(id)) {
        logger.info('An admin cancelled test %s', id);
      }
    });

    // If the server comes online, lets tell it that we are ready
    this.redis.on('message', (channel, message) => {
      if (channel !== 'server' || message !== 'start') {
        return;
      }

      logger.info('Got message that server is starting');
      testRunnersQueue.add({
        type: 'start',
        serverConfig: serverConfig
      });
    });
  }

  async getQueue(name) {
    if (Object.hasOwn(this.queues, name)) {
      return this.queues[name];
    }
    const port = nconf.get('redis:port') ?? 6379;
    const host = nconf.get('redis:host') ?? '127.0.0.1';
    const password = nconf.get('redis:password');
    logger.info(`Connecting queue ${name} on ${host}:${port}`);

    const queue = new Queue(name, {
      redis: {
        port,
        host,
        password,
        tls: nconf.get('redis:tls') ? { servername: host } : undefined,
        retryStrategy: times => {
          const delay = Math.min(times * 200, 3000);
          logger.info(
            `Retry ${name} attempt ${times}: Retrying in ${delay} ms`
          );
          return delay;
        },
        reconnectOnError: error => {
          logger.error(`Reconnect on error: ${error.message}`);
          // Decide whether to reconnect based on error message content
          if (error.message.includes('ECONNRESET')) {
            logger.info('Reconnecting again, got a ECONNRESET');
            return true;
          }
          return false;
        }
      }
    });

    queue.on('error', error => {
      logger.error('Error in %s queue: %s', name, error);
    });

    queue.on('lock-extension-failed', function (job, error) {
      logger.error('lock-extension-failed in %s queue: %s', name, error);
    });

    // Redis can start after the testrunner, for example when the machine
    // starts. Wait for it: Docker does not start a container again when it
    // stopped less than 10 seconds after its start.
    for (let seconds = 0; queue.client.status !== 'ready'; seconds++) {
      if (this.stopping) {
        throw new Error('The queue is not available');
      }
      if (seconds > 0 && seconds % 30 === 0) {
        logger.info(`Waiting for the Redis like queue on ${host}:${port}`);
      }
      await delay(1000);
    }
    logger.info('Your queue %s is ready', name);
    this.queues[name] = queue;
    return queue;
  }

  async stop() {
    // Make sure the redis connection we handle ourselves is closed
    this.redis.quit();
  }
}

export const queueHandler = new QueueHandler();
