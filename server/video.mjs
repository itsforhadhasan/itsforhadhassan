import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { check, maxVideo, mediaPattern } from './schema.mjs';

const execute = promisify(execFile);
const original = fileURLToPath(new URL('../public/forhad-intro.mp4', import.meta.url));
const input = ['-v','error','-protocol_whitelist','file','-f','mov','-enable_drefs','0'];
let busy = false;

async function run(program, args) {
  try {
    const {stdout} = await execute(process.env.VERCEL ? join(process.cwd(), "node_modules", "@"+program+"-installer", "linux-x64", program) : program, args, { windowsHide:true, timeout:300_000, maxBuffer:512*1024 });
    return stdout;
  } catch (err) {
    if (err.code === 'ENOENT') check(false,'The local editor needs FFmpeg and ffprobe for video changes.',503);
    check(false, 'Cannot read or process this video. Use a shorter H.264 MP4 with AAC audio.',422);
  }
}

async function inspect(path) {
  const details = JSON.parse(await run('ffprobe', [...input, '-show_entries','format=duration:stream=codec_type,codec_name,width,height','-of','json',path]));
  const video = details.streams.find(s => s.codec_type === 'video');
  const audio = details.streams.find(s => s.codec_type === 'audio');
  const duration = Number(details.format.duration);
  check(video?.codec_name === 'h264' && (!audio || audio.codec_name === 'aac'), 'Use an H.264 MP4 with AAC audio or no audio.');
  check(video.width > 0 && video.height > 0 && video.width * video.height <= 4096*2160, 'Use a video up to 4K.');
  check(Number.isFinite(duration) && duration > 0 && duration <= 1800, 'Use a video up to 30 minutes long.');
  return duration;
}

export async function processVideo(store, data) {
  check(!busy, 'Another video is processing. Try again shortly.', 409);
  busy = true;
  let dir;
  try {
    dir = await mkdtemp(join(tmpdir(), 'portfolio-media-'));
    const local = join(dir, 'source.mp4');
    if (Buffer.isBuffer(data)) {
      check(data.length <= maxVideo && data.subarray(4,8).toString() === 'ftyp', 'Choose an MP4 file up to 128 MB.');
      await writeFile(local, data);
      await inspect(local);
      return store.upload(data,true);
    }
    const {id, start, end, mute} = data;
    check(id === '' || (typeof id === 'string' && mediaPattern.test(id) && id.endsWith('.mp4')), 'Choose a valid video.');
    check(typeof mute === 'boolean' && Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end - start >= 0.1, 'Check the start and end times.');
    if (id) await writeFile(local, await store.file(id));
    const source = id ? local : original;
    const duration = await inspect(source);
    check(start < duration && end <= duration + 0.25, 'The selected time is outside this video.');
    const output = join(dir,'clip.mp4');
    await run('ffmpeg', [
      '-nostdin', ...input, '-ss', String(start), '-i', source, '-t', String(end-start),
      '-map','0:v:0', ...(mute ? ['-an'] : ['-map','0:a:0?', '-c:a','aac','-b:a','160k']),
      '-c:v','libx264','-threads','3','-preset','veryfast','-crf','19','-pix_fmt','yuv420p',
      '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-movflags','+faststart','-map_metadata','-1',
      '-fs',String(maxVideo+1),output,
    ]);
    check((await stat(output)).size <= maxVideo, 'The clip is too large. Try a shorter range.',413);
    const actual = await inspect(output);
    check(Math.abs(actual - (end-start)) < 0.4, 'The clip ended early. Try a shorter range.');
    return store.upload(await readFile(output),true);
  } finally {
    busy = false;
    if (dir) await rm(dir,{recursive:true,force:true,maxRetries:2});
  }
}

// A browser can seek without downloading the whole file again.
export function rangeFor(header, size) {
  if (!header) return [0, size-1];
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0,size-Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]),size-1) : size-1;
  return start <= end && start < size ? [start,end] : null;
}
