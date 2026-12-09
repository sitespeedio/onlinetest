import { createRequire } from 'node:module';

import {
  Registry,
  Histogram,
  Counter,
  Gauge,
  Summary,
  collectDefaultMetrics
} from 'prom-client';

const require = createRequire(import.meta.url);
const { version } = require('../package.json');

export const register = new Registry();

register.setDefaultLabels({ service: 'sitespeedio_server' });
// The default precision of 10 ms makes 10 ms the lowest event loop lag
collectDefaultMetrics({ register, eventLoopMonitoringPrecision: 1 });

// HTTP metrics
export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'],
  // Many buckets, so that the median and the 90th percentile from them are
  // close to the real values
  buckets: [
    0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.15, 0.25, 0.5, 1, 2.5, 5, 10
  ],
  registers: [register]
});

export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register]
});

// Queue metrics
export const queueSize = new Gauge({
  name: 'queue_size',
  help: 'Number of jobs waiting in the queue',
  labelNames: ['queue'],
  registers: [register]
});

export const queueJobsActive = new Gauge({
  name: 'queue_jobs_active',
  help: 'Number of jobs currently being processed',
  labelNames: ['queue'],
  registers: [register]
});

// Database metrics
export const databaseQueryDuration = new Histogram({
  name: 'db_query_duration_seconds',
  help: 'PostgreSQL query latency in seconds',
  labelNames: ['query'],
  buckets: [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 5],
  registers: [register]
});

export const databasePoolActiveConnections = new Gauge({
  name: 'db_pool_active_connections',
  help: 'Number of active database pool connections',
  registers: [register]
});

export const databasePoolIdleConnections = new Gauge({
  name: 'db_pool_idle_connections',
  help: 'Number of idle database pool connections',
  registers: [register]
});

export const databasePoolWaitingRequests = new Gauge({
  name: 'db_pool_waiting_requests',
  help: 'Number of requests waiting for a database connection',
  registers: [register]
});

// Test metrics
export const testsSubmittedTotal = new Counter({
  name: 'tests_submitted_total',
  help: 'Total number of tests submitted',
  labelNames: ['test_type', 'browser', 'location'],
  registers: [register]
});

export const testsCompletedTotal = new Counter({
  name: 'tests_completed_total',
  help: 'Total number of tests completed successfully',
  labelNames: ['test_type', 'browser', 'location'],
  registers: [register]
});

export const testsFailedTotal = new Counter({
  name: 'tests_failed_total',
  help: 'Total number of tests that failed',
  labelNames: ['test_type', 'browser', 'location'],
  registers: [register]
});

// Few tests run each hour, so a percentile from histogram buckets is only a
// guess. A summary gives the exact median and 90th percentile of the tests
// in the last hour.
const lastHour = { maxAgeSeconds: 3600, ageBuckets: 6 };

export const testQueueWaitSeconds = new Summary({
  name: 'test_queue_wait_seconds',
  help: 'Time from when a test is added until a testrunner starts it, the last hour',
  labelNames: ['location'],
  percentiles: [0.5, 0.9, 0.99],
  ...lastHour,
  registers: [register]
});

export const testDurationSeconds = new Summary({
  name: 'test_duration_seconds',
  help: 'Time from when a testrunner starts a test until the result arrives, the last hour',
  labelNames: ['test_type', 'browser', 'location', 'status'],
  percentiles: [0.5, 0.9, 0.99],
  ...lastHour,
  registers: [register]
});

export const onlinetestInfo = new Gauge({
  name: 'onlinetest_info',
  help: 'The version of the onlinetest server, always 1',
  labelNames: ['version'],
  registers: [register]
});
onlinetestInfo.set({ version }, 1);

// The versions that each testrunner sends with its heartbeat
export const testrunnerInfo = new Gauge({
  name: 'testrunner_info',
  help: 'The version of a testrunner and the sitespeed.io image that it runs, always 1',
  labelNames: ['location', 'hostname', 'version', 'sitespeedio_image'],
  registers: [register]
});

export const testrunnerImageCreated = new Gauge({
  name: 'testrunner_sitespeedio_image_created_seconds',
  help: 'When the sitespeed.io image of a testrunner was built, as a Unix time. It changes when the testrunner gets a new image',
  labelNames: ['location', 'hostname'],
  registers: [register]
});

// The machines of the testrunners, sent with each heartbeat
const machineMetric = (name, help) =>
  new Gauge({
    name,
    help,
    labelNames: ['location', 'hostname'],
    registers: [register]
  });

export const machineMetrics = {
  cpuUsage: machineMetric(
    'testrunner_cpu_usage_ratio',
    'Share of all CPU time that the testrunner machine used since the last heartbeat'
  ),
  cpuIowait: machineMetric(
    'testrunner_cpu_iowait_ratio',
    'Share of all CPU time that waited for the disk since the last heartbeat'
  ),
  cpuSteal: machineMetric(
    'testrunner_cpu_steal_ratio',
    'Share of all CPU time that the virtual machine host took since the last heartbeat'
  ),
  load1: machineMetric(
    'testrunner_load1',
    'Load average over 1 minute of the testrunner machine'
  ),
  cpus: machineMetric(
    'testrunner_cpus',
    'Number of CPUs of the testrunner machine'
  ),
  memoryAvailableBytes: machineMetric(
    'testrunner_memory_available_bytes',
    'Memory that the testrunner machine can use for new processes'
  ),
  memoryTotalBytes: machineMetric(
    'testrunner_memory_total_bytes',
    'All memory of the testrunner machine'
  ),
  diskFreeBytes: machineMetric(
    'testrunner_disk_free_bytes',
    'Free space on the disk of the testrunner machine'
  ),
  diskTotalBytes: machineMetric(
    'testrunner_disk_total_bytes',
    'Size of the disk of the testrunner machine'
  )
};

// Infrastructure metrics
export const testRunnersConnected = new Gauge({
  name: 'test_runners_connected',
  help: 'Number of connected test runners per location',
  labelNames: ['location'],
  registers: [register]
});

export const redisConnectionUp = new Gauge({
  name: 'redis_connection_up',
  help: 'Whether the Redis/KeyDB connection is healthy (1 = up, 0 = down)',
  registers: [register]
});
