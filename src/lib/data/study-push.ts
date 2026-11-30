import "server-only";

export function studyPushConfig() {
  const publicKey = process.env.STUDY_PUSH_PUBLIC_KEY;
  const privateKey = process.env.STUDY_PUSH_PRIVATE_KEY;
  const subject = process.env.STUDY_PUSH_SUBJECT;
  const jobSecret = process.env.STUDY_PUSH_JOB_SECRET;
  if (!publicKey || !/^[A-Za-z0-9_-]{87}$/.test(publicKey) ||
    !privateKey || !/^[A-Za-z0-9_-]{43}$/.test(privateKey) ||
    !subject || !/^mailto:[^\s@]+@[^\s@]+$/.test(subject) || !jobSecret || jobSecret.length < 32) return null;
  return { publicKey, privateKey, subject, jobSecret };
}
