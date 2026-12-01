const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');


export interface StructuredEducation {
  degree: string;
  institution?: string;
  year?: string;
  percentage?: string;
  cgpa?: string;
}

export interface StructuredExperience {
  company: string;
  role: string;
  startDate?: string;
  endDate?: string;
  description: string[];
  technologies: string[];
}

export interface StructuredProject {
  title: string;
  description: string;
  technologies: string[];
  role?: string;
}

export interface StructuredResumeJSON {
  name: string | null;
  email: string | null;
  phone: string | null;
  location?: string | null;
  summary: string | null;
  education: StructuredEducation[];
  experience: StructuredExperience[];
  skills: string[];
  projects: StructuredProject[];
  certifications: string[];
  achievements: string[];
  languages: string[];
  internships: StructuredExperience[];
}

const EXTENSIVE_SKILLS_CATALOG = [
  // Languages & Core
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'C', 'Go', 'Rust', 'PHP', 'Ruby', 'Swift', 'Kotlin', 'R', 'Scala', 'Dart', 'Shell', 'Bash', 'Perl', 'HTML', 'HTML5', 'CSS', 'CSS3', 'Sass', 'SCSS', 'SQL', 'NoSQL', 'GraphQL',
  // Frontend
  'React', 'React.js', 'React Native', 'Next.js', 'Angular', 'Vue', 'Vue.js', 'Svelte', 'Redux', 'Zustand', 'Tailwind', 'Tailwind CSS', 'Bootstrap', 'Material-UI', 'MUI', 'Chakra UI', 'jQuery', 'Webpack', 'Vite', 'Babel',
  // Backend & Frameworks
  'Node.js', 'Express', 'Express.js', 'NestJS', 'Django', 'Flask', 'FastAPI', 'Spring', 'Spring Boot', 'ASP.NET', '.NET', 'Laravel', 'Ruby on Rails', 'Koa', 'Fastify',
  // Databases & Caching
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'SQLite', 'MariaDB', 'Oracle', 'Cassandra', 'DynamoDB', 'Elasticsearch', 'Firebase', 'Supabase', 'Prisma', 'Sequelize', 'Mongoose',
  // DevOps & Cloud
  'AWS', 'Amazon Web Services', 'Azure', 'GCP', 'Google Cloud', 'Docker', 'Kubernetes', 'CI/CD', 'Jenkins', 'GitHub Actions', 'GitLab CI', 'Terraform', 'Ansible', 'Nginx', 'Linux', 'Unix', 'Git', 'GitHub', 'GitLab',
  // AI / ML & Data Science
  'Machine Learning', 'Deep Learning', 'Data Science', 'TensorFlow', 'PyTorch', 'Scikit-Learn', 'OpenCV', 'Pandas', 'NumPy', 'NLP', 'Natural Language Processing', 'LangChain', 'OpenAI',
  // Testing & Tools
  'Jest', 'Cypress', 'Playwright', 'Mocha', 'Chai', 'Postman', 'Swagger', 'Jira', 'Confluence', 'Agile', 'Scrum', 'Kanban', 'REST', 'REST API', 'RESTful APIs', 'Microservices', 'WebSockets'
];

/**
 * Extract raw text from buffer based on file extension (PDF, DOCX, DOC, TXT)
 */
export async function extractTextFromBuffer(buffer: Buffer, fileName: string): Promise<string> {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (ext === 'pdf' || buffer.slice(0, 5).toString('ascii') === '%PDF-') {
    try {
      const data = await pdfParse(buffer);
      const text = data.text ? data.text.trim() : '';
      if (!text || text.length < 5) {
        throw new Error('PDF returned empty text.');
      }
      return text;
    } catch (err: any) {
      console.error('PDF text extraction error:', err);
      throw new Error('Unable to extract text from this resume. Please upload a readable PDF or DOCX file.');
    }
  }

  if (ext === 'docx' || ext === 'doc') {
    try {
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value ? result.value.trim() : '';
      if (!text || text.length < 5) {
        throw new Error('DOCX returned empty text.');
      }
      return text;
    } catch (err: any) {
      console.error('DOCX text extraction error:', err);
      throw new Error('Unable to extract text from this resume. Please upload a readable PDF or DOCX file.');
    }
  }

  if (ext === 'txt') {
    const text = buffer.toString('utf-8').trim();
    if (!text || text.length < 3) {
      throw new Error('TXT file is empty.');
    }
    return text;
  }

  throw new Error('Unsupported file format. Please upload a readable PDF, DOCX, or TXT resume file.');
}

/**
 * Parses raw text extracted from a resume into structured JSON format.
 * NEVER generates fake candidate information. Uses null or [] if missing.
 */
export function parseResumeDocument(rawText: string, fileName = ''): {
  rawText: string;
  structuredJson: StructuredResumeJSON;
} {
  const text = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) {
    throw new Error('Unable to extract text from this resume. Please upload a readable PDF or DOCX file.');
  }

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const lowerText = text.toLowerCase();

  // 1. Extract Email
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : null;

  // 2. Extract Phone
  const phoneMatch = text.match(/(\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/);
  const phone = phoneMatch ? phoneMatch[0] : null;

  // 3. Extract Candidate Name
  let name: string | null = null;
  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const line = lines[i];
    // Skip line if it contains email, phone, web link, or common resume titles
    if (
      line.includes('@') ||
      /\d{5,}/.test(line) ||
      line.toLowerCase().includes('resume') ||
      line.toLowerCase().includes('curriculum vitae') ||
      line.toLowerCase().includes('page') ||
      line.length > 40
    ) {
      continue;
    }
    // Check if line looks like a person's name (alphabetic + spaces)
    if (/^[a-zA-Z\s.'-]{2,40}$/.test(line)) {
      name = line;
      break;
    }
  }

  // 4. Extract Location
  let location: string | null = null;
  const locationMatch = text.match(/(?:location|address|city|residing in):\s*([^\n]+)/i);
  if (locationMatch) {
    location = locationMatch[1].trim();
  }

  // 5. Section Header Detection Helper
  const findSectionLines = (headerKeywords: string[]): string[] => {
    const sectionLines: string[] = [];
    let isCapturing = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const isHeader = headerKeywords.some((kw) =>
        new RegExp(`^(\\d+\\.)?\\s*${kw}\\b`, 'i').test(line) ||
        (line.length < 35 && line.toUpperCase() === kw.toUpperCase())
      );

      if (isHeader) {
        isCapturing = true;
        continue;
      }

      if (isCapturing) {
        // Stop capturing if we hit another section header
        const isNextHeader = [
          'education', 'academic', 'experience', 'work experience', 'employment',
          'skills', 'technical skills', 'projects', 'key projects', 'certifications',
          'achievements', 'languages', 'summary', 'objective', 'profile', 'internships'
        ].some((kw) =>
          new RegExp(`^(\\d+\\.)?\\s*${kw}\\b`, 'i').test(line) ||
          (line.length < 35 && line.toUpperCase() === kw.toUpperCase())
        );

        if (isNextHeader) {
          break;
        }
        sectionLines.push(line);
      }
    }
    return sectionLines;
  };

  // 6. Extract Summary
  let summary: string | null = null;
  const summaryLines = findSectionLines(['summary', 'professional summary', 'objective', 'about me', 'profile']);
  if (summaryLines.length > 0) {
    summary = summaryLines.join(' ');
  }

  // 7. Extract Skills (Strict matching against text)
  const skillsSet = new Set<string>();
  for (const skill of EXTENSIVE_SKILLS_CATALOG) {
    // Regex for word boundary matching
    const escaped = skill.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-zA-Z0-9#+.])${escaped}(?:$|[^a-zA-Z0-9#+.])`, 'i');
    if (regex.test(text)) {
      skillsSet.add(skill);
    }
  }
  const skills = Array.from(skillsSet);

  // 8. Extract Education
  const education: StructuredEducation[] = [];
  const eduLines = findSectionLines(['education', 'academic background', 'qualification', 'qualifications']);
  if (eduLines.length > 0) {
    let currentEdu: Partial<StructuredEducation> | null = null;
    for (const line of eduLines) {
      const degreeMatch = line.match(/(b\.?tech|m\.?tech|mca|bca|b\.?s|m\.?s|bachelor|master|ph\.?d|diploma|associate|high school)/i);
      const yearMatch = line.match(/(20\d{2}|19\d{2})/);
      const gpaMatch = line.match(/(\d\.\d{1,2}\s*\/\s*\d{1,2}|\d{2,3}%|cgpa:\s*\d\.\d)/i);

      if (degreeMatch || !currentEdu) {
        if (currentEdu && currentEdu.degree) {
          education.push(currentEdu as StructuredEducation);
        }
        currentEdu = {
          degree: line,
          institution: undefined,
          year: yearMatch ? yearMatch[0] : undefined,
          cgpa: gpaMatch ? gpaMatch[0] : undefined,
        };
      } else if (currentEdu) {
        if (!currentEdu.institution && !/\d/.test(line)) {
          currentEdu.institution = line;
        } else if (yearMatch && !currentEdu.year) {
          currentEdu.year = yearMatch[0];
        }
      }
    }
    if (currentEdu && currentEdu.degree) {
      education.push(currentEdu as StructuredEducation);
    }
  }

  // 9. Extract Work Experience
  const experience: StructuredExperience[] = [];
  const expLines = findSectionLines(['experience', 'work experience', 'employment history', 'professional experience']);
  if (expLines.length > 0) {
    let currentExp: StructuredExperience | null = null;
    for (const line of expLines) {
      const dateMatch = line.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4})\s*[-–—\s]\s*(present|current|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4})/i);

      if (dateMatch || line.toLowerCase().includes('developer') || line.toLowerCase().includes('engineer') || line.toLowerCase().includes('intern') || line.toLowerCase().includes('manager')) {
        if (currentExp && (currentExp.company || currentExp.role)) {
          experience.push(currentExp);
        }
        currentExp = {
          role: line,
          company: 'Company Not Specified',
          startDate: dateMatch ? dateMatch[1] : undefined,
          endDate: dateMatch ? dateMatch[2] : undefined,
          description: [],
          technologies: [],
        };
      } else if (currentExp) {
        if (currentExp.company === 'Company Not Specified' && !line.startsWith('-') && !line.startsWith('•')) {
          currentExp.company = line;
        } else {
          currentExp.description.push(line.replace(/^[-•*]\s*/, ''));
        }
      }
    }
    if (currentExp && (currentExp.company || currentExp.role)) {
      experience.push(currentExp);
    }
  }

  // 10. Extract Internships
  const internships: StructuredExperience[] = [];
  const internLines = findSectionLines(['internships', 'internship experience']);
  if (internLines.length > 0) {
    let currentIntern: StructuredExperience | null = null;
    for (const line of internLines) {
      if (!currentIntern) {
        currentIntern = {
          role: line,
          company: 'Company Not Specified',
          description: [],
          technologies: [],
        };
      } else {
        currentIntern.description.push(line.replace(/^[-•*]\s*/, ''));
      }
    }
    if (currentIntern) {
      internships.push(currentIntern);
    }
  }

  // 11. Extract Projects
  const projects: StructuredProject[] = [];
  const projLines = findSectionLines(['projects', 'key projects', 'personal projects', 'academic projects']);
  if (projLines.length > 0) {
    let currentProj: StructuredProject | null = null;
    for (const line of projLines) {
      if (!currentProj || line.length < 40 && !line.startsWith('-') && !line.startsWith('•')) {
        if (currentProj) {
          projects.push(currentProj);
        }
        currentProj = {
          title: line,
          description: '',
          technologies: [],
        };
      } else if (currentProj) {
        currentProj.description = currentProj.description ? `${currentProj.description} ${line}` : line;
      }
    }
    if (currentProj) {
      projects.push(currentProj);
    }
  }

  // 12. Extract Certifications
  const certLines = findSectionLines(['certifications', 'licenses', 'courses']);
  const certifications = certLines.map((l) => l.replace(/^[-•*]\s*/, '')).filter((l) => l.length > 3);

  // 13. Extract Achievements
  const achieveLines = findSectionLines(['achievements', 'honors', 'awards']);
  const achievements = achieveLines.map((l) => l.replace(/^[-•*]\s*/, '')).filter((l) => l.length > 3);

  // 14. Extract Languages
  const langLines = findSectionLines(['languages', 'language proficiency']);
  const languages = langLines.map((l) => l.replace(/^[-•*]\s*/, '')).filter((l) => l.length > 2);

  const structuredJson: StructuredResumeJSON = {
    name,
    email,
    phone,
    location,
    summary,
    education,
    experience,
    skills,
    projects,
    certifications,
    achievements,
    languages,
    internships,
  };

  return {
    rawText: text,
    structuredJson,
  };
}

/**
 * Backward-compatible helper for legacy API endpoints and views
 */
export function parseResumeText(rawText: string, fileName = '') {
  const parsed = parseResumeDocument(rawText, fileName);
  const firstEdu = parsed.structuredJson.education[0];
  return {
    ...parsed.structuredJson,
    degree: firstEdu?.degree || null,
    college: firstEdu?.institution || null,
    graduationYear: firstEdu?.year ? parseInt(firstEdu.year) || null : null,
    education: firstEdu?.degree || null,
    rawText: parsed.rawText,
    structuredJson: parsed.structuredJson,
  };
}
