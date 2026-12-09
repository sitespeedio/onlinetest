import os from 'node:os';
import { readFileSync, statfsSync } from 'node:fs';

function sumTimes(times, key) {
  return times.reduce((total, time) => total + time[key], 0);
}

// The first line of /proc/stat has the CPU time of the whole machine since
// boot: user nice system idle iowait irq softirq steal. In a container it is
// the time of the host, which is what we want.
function readCpuTimes() {
  try {
    const fields = readFileSync('/proc/stat', 'utf8')
      .split('\n', 1)[0]
      .trim()
      .split(/\s+/)
      .slice(1, 9)
      .map(Number);
    const [user, nice, system, idle, iowait, irq, softirq, steal] = fields;
    return {
      total: user + nice + system + idle + iowait + irq + softirq + steal,
      idle,
      iowait,
      steal
    };
  } catch {
    // No /proc/stat (macOS): use the CPU times that Node.js has. They do
    // not have iowait and steal.
    const times = os.cpus().map(cpu => cpu.times);
    const idle = sumTimes(times, 'idle');
    return {
      total:
        idle +
        sumTimes(times, 'user') +
        sumTimes(times, 'nice') +
        sumTimes(times, 'sys') +
        sumTimes(times, 'irq'),
      idle
    };
  }
}

let previousCpuTimes = readCpuTimes();

function share(part, total) {
  return part === undefined || total <= 0 ? undefined : part / total;
}

/**
 * The load of this machine since the previous call. The CPU values are
 * shares from 0 to 1 of all CPU time in that period.
 */
export function getMachineStats() {
  const cpuTimes = readCpuTimes();
  const total = cpuTimes.total - previousCpuTimes.total;
  const idle = cpuTimes.idle - previousCpuTimes.idle;
  const iowait =
    cpuTimes.iowait === undefined
      ? undefined
      : cpuTimes.iowait - previousCpuTimes.iowait;
  const steal =
    cpuTimes.steal === undefined
      ? undefined
      : cpuTimes.steal - previousCpuTimes.steal;
  previousCpuTimes = cpuTimes;

  let disk = {};
  try {
    // The disk of the machine. In Docker it is the disk with the images and
    // containers. Not the temporary folder: it can be in memory (tmpfs).
    const stats = statfsSync('/');
    disk = {
      diskFreeBytes: stats.bavail * stats.bsize,
      diskTotalBytes: stats.blocks * stats.bsize
    };
  } catch {
    // Some file systems do not support statfs
  }

  return {
    cpuUsage: share(total - idle - (iowait ?? 0), total),
    cpuIowait: share(iowait, total),
    cpuSteal: share(steal, total),
    load1: os.loadavg()[0],
    cpus: os.availableParallelism(),
    memoryAvailableBytes: os.freemem(),
    memoryTotalBytes: os.totalmem(),
    ...disk
  };
}
