const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const publicDirectory = path.join(process.cwd(), 'public', 'uploads', 'resumes');
  const privateDirectory = path.join(process.cwd(), 'private', 'resumes');
  await fs.mkdir(privateDirectory, { recursive: true });
  const resumes = await prisma.resume.findMany({
    where: { file_path: { startsWith: '/uploads/resumes/' } },
    select: { id: true, candidate_id: true, file_path: true },
  });
  const grouped = new Map();
  for (const resume of resumes) grouped.set(resume.file_path, [...(grouped.get(resume.file_path) || []), resume]);

  let movedFiles = 0;
  let missingSources = 0;
  for (const [filePath, records] of grouped) {
    const source = path.join(publicDirectory, path.basename(filePath));
    try {
      await fs.access(source);
    } catch {
      await prisma.resume.updateMany({
        where: { file_path: filePath },
        data: { file_path: 'text' },
      });
      missingSources += records.length;
      continue;
    }

    const byCandidate = new Map();
    for (const record of records) byCandidate.set(record.candidate_id, [...(byCandidate.get(record.candidate_id) || []), record]);
    for (const [candidateId, candidateRecords] of byCandidate) {
      const extension = path.extname(path.basename(filePath)).toLowerCase();
      const fileName = `${candidateId}_${randomUUID()}${extension}`;
      const target = path.join(privateDirectory, fileName);
      await fs.copyFile(source, target);
      await prisma.resume.updateMany({
        where: { candidate_id: candidateId, file_path: filePath },
        data: { file_path: `private/resumes/${fileName}` },
      });
      movedFiles += 1;
    }
    await fs.unlink(source);
  }

  try {
    const publicFiles = await fs.readdir(publicDirectory);
    for (const name of publicFiles) {
      const source = path.join(publicDirectory, name);
      const destination = path.join(privateDirectory, `unlinked_${randomUUID()}_${path.basename(name)}`);
      await fs.rename(source, destination);
      movedFiles += 1;
    }
    await fs.rmdir(publicDirectory);
    await fs.rmdir(path.dirname(publicDirectory));
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTEMPTY') throw error;
  }

  console.log(`Resume privacy migration complete. Files moved: ${movedFiles}; records without source files: ${missingSources}.`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
