const fs = require('fs');
const os = require('os');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const normalize = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
const grouped = (rows, keyOf) => {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    groups.set(key, [...(groups.get(key) || []), row]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
};

async function main() {
  await prisma.$queryRawUnsafe('PRAGMA wal_checkpoint(FULL)').catch(() => undefined);
  const databaseFile = path.join(process.cwd(), 'prisma', 'dev.db');
  if (fs.existsSync(databaseFile)) {
    const backupFile = path.join(os.tmpdir(), `major-project-dev-before-dedupe-${Date.now()}.db`);
    fs.copyFileSync(databaseFile, backupFile);
    console.log(`Database backup saved to temporary storage: ${backupFile}`);
  }

  const deleted = { jobSkills: 0, resumeSkills: 0, questions: 0, answers: 0, questionBank: 0, notifications: 0, performanceMetrics: 0 };

  await prisma.$transaction(async (tx) => {
    const jobSkills = await tx.jobSkill.findMany({ orderBy: { id: 'asc' } });
    for (const group of grouped(jobSkills, (row) => `${row.job_id}|${normalize(row.skill_name)}`)) {
      const keep = group[0];
      const remove = group.slice(1).map((row) => row.id);
      deleted.jobSkills += (await tx.jobSkill.deleteMany({ where: { id: { in: remove } } })).count;
    }

    const resumeSkills = await tx.resumeSkill.findMany({ orderBy: { id: 'asc' } });
    for (const group of grouped(resumeSkills, (row) => `${row.resume_id}|${normalize(row.skill_name)}`)) {
      const remove = group.slice(1).map((row) => row.id);
      deleted.resumeSkills += (await tx.resumeSkill.deleteMany({ where: { id: { in: remove } } })).count;
    }

    const questions = await tx.interviewQuestion.findMany({ include: { _count: { select: { answers: true } } } });
    for (const group of grouped(questions, (row) => `${row.interview_id}|${row.order_index}`)) {
      if (group.some((row) => normalize(row.question_text) !== normalize(group[0].question_text))) {
        throw new Error(`Different questions share one interview position (${group[0].interview_id}, ${group[0].order_index}); review them before deduplication.`);
      }
      group.sort((a, b) => b._count.answers - a._count.answers || a.created_at - b.created_at || a.id.localeCompare(b.id));
      const keep = group[0];
      const remove = group.slice(1).map((row) => row.id);
      for (const duplicateId of remove) {
        const duplicateAnswers = await tx.answer.findMany({ where: { interview_question_id: duplicateId } });
        for (const answer of duplicateAnswers) {
          const alreadyAnswered = await tx.answer.findFirst({ where: { interview_question_id: keep.id, candidate_id: answer.candidate_id } });
          if (alreadyAnswered) {
            const keeper = (alreadyAnswered.overall_score ?? -1) >= (answer.overall_score ?? -1) ? alreadyAnswered : answer;
            const loserId = keeper.id === answer.id ? alreadyAnswered.id : answer.id;
            await tx.answer.delete({ where: { id: loserId } });
            deleted.answers += 1;
            if (keeper.id === answer.id) {
              await tx.answer.update({ where: { id: answer.id }, data: { interview_question_id: keep.id } });
            }
          } else {
            await tx.answer.update({ where: { id: answer.id }, data: { interview_question_id: keep.id } });
          }
        }
      }
      deleted.questions += (await tx.interviewQuestion.deleteMany({ where: { id: { in: remove } } })).count;
    }

    const answers = await tx.answer.findMany({ orderBy: { answered_at: 'asc' } });
    for (const group of grouped(answers, (row) => `${row.interview_question_id}|${row.candidate_id}`)) {
      group.sort((a, b) => (b.overall_score ?? -1) - (a.overall_score ?? -1) || a.answered_at - b.answered_at || a.id.localeCompare(b.id));
      deleted.answers += (await tx.answer.deleteMany({ where: { id: { in: group.slice(1).map((row) => row.id) } } })).count;
    }

    const questionBank = await tx.questionBank.findMany({ orderBy: [{ created_at: 'asc' }, { id: 'asc' }] });
    for (const group of grouped(questionBank, (row) => [row.question, row.category, row.difficulty, row.skill].map(normalize).join('|'))) {
      deleted.questionBank += (await tx.questionBank.deleteMany({ where: { id: { in: group.slice(1).map((row) => row.id) } } })).count;
    }

    const notifications = await tx.notification.findMany({ orderBy: [{ created_at: 'asc' }, { id: 'asc' }] });
    for (const group of grouped(notifications, (row) => `${row.user_id}|${normalize(row.title)}|${normalize(row.message)}`)) {
      deleted.notifications += (await tx.notification.deleteMany({ where: { id: { in: group.slice(1).map((row) => row.id) } } })).count;
    }

    const metrics = await tx.performanceMetric.findMany({ orderBy: { updated_at: 'desc' } });
    for (const group of grouped(metrics, (row) => row.candidate_id)) {
      deleted.performanceMetrics += (await tx.performanceMetric.deleteMany({ where: { id: { in: group.slice(1).map((row) => row.id) } } })).count;
    }
  }, { timeout: 30000 });

  console.log('Removed duplicate records:', deleted);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
