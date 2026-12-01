export function interviewReportNotificationMessage(
  candidateName: string,
  interviewTitle: string,
  overallScore: number,
  interviewId: string
): string {
  return `${candidateName} completed ${interviewTitle} with an overall score of ${overallScore}/100. View report: /recruiter/interviews/${interviewId}/report`;
}

export function candidateInterviewResultNotificationMessage(
  interviewTitle: string,
  overallScore: number,
  interviewId: string
): string {
  return `Your interview for ${interviewTitle} is completed. Overall score: ${overallScore}/100. View result: /candidate/interviews/${interviewId}/review`;
}
