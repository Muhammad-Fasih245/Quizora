import 'dotenv/config';
import * as https from 'https';
import { AppDataSource } from '../database/data-source';
import { resolveQuestionImageUrl, QUESTION_IMAGE_URL_BY_TEXT } from '../database/question-image-urls';
import { Question } from '../entities';

function verifyImageUrl(
  url: string,
  maxRedirects = 5,
): Promise<{ ok: boolean; status: number; contentType: string; bytes: number }> {
  return new Promise((resolve) => {
    const req = https.request(
      url,
      {
        method: 'GET',
        headers: {
          'User-Agent':
            'QuizoraCurriculumBot/1.0 (https://localhost; dev@quizora.edu)',
          Accept: 'image/*,*/*',
        },
        timeout: 10000,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status === 429 && maxRedirects > 0) {
          res.resume();
          setTimeout(() => {
            void verifyImageUrl(url, maxRedirects - 1).then(resolve);
          }, 1200);
          return;
        }
        if (
          status >= 300 &&
          status < 400 &&
          res.headers.location &&
          maxRedirects > 0
        ) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          void verifyImageUrl(next, maxRedirects - 1).then(resolve);
          return;
        }
        let bytes = 0;
        res.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
        });
        res.on('end', () => {
          const contentType = String(res.headers['content-type'] || '');
          resolve({
            ok: status === 200 && contentType.startsWith('image/') && bytes > 100,
            status,
            contentType,
            bytes,
          });
        });
      },
    );
    req.on('error', () =>
      resolve({ ok: false, status: 0, contentType: 'network-error', bytes: 0 }),
    );
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, status: 0, contentType: 'timeout', bytes: 0 });
    });
    req.end();
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const uniqueUrls = Array.from(
    new Set(Object.values(QUESTION_IMAGE_URL_BY_TEXT)),
  );
  console.log(`Verifying ${uniqueUrls.length} unique internet image URLs...`);

  const verifiedMap = new Map<string, boolean>();
  for (const url of uniqueUrls) {
    const result = await verifyImageUrl(url);
    verifiedMap.set(url, result.ok);
    console.log(
      `  [${result.ok ? 'OK' : 'FAIL'}] HTTP ${result.status} (${result.contentType}, ${result.bytes} B) -> ${url}`,
    );
    await sleep(220);
  }

  const failedUrls = uniqueUrls.filter((u) => !verifiedMap.get(u));
  if (failedUrls.length > 0) {
    console.error(
      `Aborting database update: ${failedUrls.length} URL(s) failed verification:`,
      failedUrls,
    );
    process.exit(1);
  }

  await AppDataSource.initialize();
  try {
    const questionRepo = AppDataSource.getRepository(Question);
    const questions = await questionRepo.find({
      relations: ['category'],
      order: { question_text: 'ASC' },
    });

    let updatedCount = 0;
    let unchangedCount = 0;
    const unmatched: string[] = [];

    for (const q of questions) {
      const targetUrl = resolveQuestionImageUrl(q.question_text);
      if (!targetUrl) {
        unmatched.push(`[${q.category?.name}] ${q.question_text}`);
        continue;
      }
      if (q.image_url === targetUrl) {
        unchangedCount += 1;
        continue;
      }
      await questionRepo.update(
        { question_id: q.question_id },
        { image_url: targetUrl },
      );
      updatedCount += 1;
    }

    console.log('\n============================================================');
    console.log(`Total DB Questions Checked : ${questions.length}`);
    console.log(`Updated with Internet URLs : ${updatedCount}`);
    console.log(`Already Up-to-date         : ${unchangedCount}`);
    console.log(`Unmatched Questions        : ${unmatched.length}`);
    if (unmatched.length > 0) {
      for (const m of unmatched) console.log(`  - ${m}`);
    }
    console.log('============================================================\n');
  } finally {
    await AppDataSource.destroy();
    console.log('Database connection closed.');
  }
}

run().catch((err) => {
  console.error('Failed to update question image URLs:', err);
  process.exit(1);
});
