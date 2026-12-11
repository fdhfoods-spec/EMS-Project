import type {
  OfferLetterTemplate,
  OnboardingEmployee,
} from "@/types/onboarding";
import { daysAgo, daysFromNow, hoursAgo, minutesAgo } from "@/lib/utils";

export const companyProfile = {
  name: "Orbit",
  legalName: "Orbit Technologies Pvt. Ltd.",
  tagline: "Experience OS",
  email: "people@orbit.team",
  website: "orbit.team",
  address: "Indiranagar, Bengaluru, Karnataka 560038",
  hiringManager: "Ananya Iyer",
  hiringManagerRole: "People Experience Lead",
};

export const offerTemplates: OfferLetterTemplate[] = [
  {
    id: "classic",
    name: "Classic",
    description: "Formal, warm, and comprehensive. Our default.",
    accent: "primary",
    content: `Dear {{employee_name}},

We are delighted to extend an offer of employment for the position of {{designation}} in the {{department}} team at {{company_name}}.

Your anticipated joining date is {{joining_date}}, and you will report to {{reporting_manager}}. This is a {{employment_type}} position, based out of our Bengaluru studio with our hybrid way of working.

At {{company_name}}, we believe great work happens when people feel trusted, supported, and inspired. We were impressed by the craft and care you bring, and we are excited about what you will add to the team.

Please review the terms of this offer and confirm your acceptance by {{response_deadline}}. If you have any questions, our People Experience team is always happy to help.

We cannot wait to welcome you aboard.

Warm regards,`,
  },
  {
    id: "warm",
    name: "Warm & personal",
    description: "Friendly and human. Perfect for a personal touch.",
    accent: "success",
    content: `Hi {{employee_name}},

We have some exciting news — we would love for you to join {{company_name}} as our new {{designation}}!

You will be part of the {{department}} team, working closely with {{reporting_manager}}, and your first day with us will be {{joining_date}}. We are building a place where thoughtful people do the best work of their careers, and we think you will feel right at home.

This is a {{employment_type}} role with plenty of room to shape what comes next. We would love to hear your decision by {{response_deadline}} — and if anything is unclear, just ask. No question is too small.

We are genuinely looking forward to building great things with you.

With warmth,`,
  },
  {
    id: "concise",
    name: "Concise",
    description: "Clear and direct. All the essentials, beautifully said.",
    accent: "info",
    content: `Dear {{employee_name}},

We are pleased to offer you the role of {{designation}} in the {{department}} team at {{company_name}}.

Joining date: {{joining_date}}
Reporting to: {{reporting_manager}}
Employment type: {{employment_type}}
Employee ID: {{employee_id}}

We believe you will do meaningful work here, alongside people who care deeply about the craft. Please confirm your acceptance by {{response_deadline}}, or reach out to People Experience with any questions.

We look forward to welcoming you to {{company_name}}.

Best regards,`,
  },
];

export const defaultOfferEmail = {
  subject: "Offer of Employment – {{designation}}",
  message: `Hello {{employee_name}},

We are delighted to offer you the position of {{designation}} at {{company_name}}.

Please review your offer letter attached to this email. We would love to hear back by {{response_deadline}}.

If you have any questions, simply reply to this email — we are here to help.

Warm regards,
{{company_name}} People Experience`,
};

export const defaultWelcomeEmail = {
  subject: "Welcome to {{company_name}}, {{employee_name}}! 🎉",
  message: `Welcome to the team, {{employee_name}}!

We are excited to have you join us as our new {{designation}}.

Your joining date is {{joining_date}}. Your manager, {{reporting_manager}}, will reach out shortly with everything you need for your first day.

We look forward to building great things together!

Warmly,
The {{company_name}} team`,
};

export const templateVariables = [
  { key: "employee_name", label: "Employee name" },
  { key: "designation", label: "Designation" },
  { key: "department", label: "Department" },
  { key: "joining_date", label: "Joining date" },
  { key: "company_name", label: "Company name" },
  { key: "employee_id", label: "Employee ID" },
  { key: "reporting_manager", label: "Reporting manager" },
  { key: "employment_type", label: "Employment type" },
  { key: "response_deadline", label: "Response deadline" },
];

export const seedOnboardings: OnboardingEmployee[] = [
  {
    id: "ob-001",
    token: "orbit-offer-riya",
    fullName: "Riya Kapoor",
    personalEmail: "riya.kapoor@gmail.com",
    phone: "+91 98201 44556",
    department: "Design",
    designation: "Product Designer",
    joiningDate: daysFromNow(16, 9),
    employeeId: "EMP011",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-002",
    status: "OFFER_SENT",
    offer: {
      templateId: "classic",
      content: offerTemplates[0].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: hoursAgo(2),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: null,
    },
    createdAt: daysAgo(2),
    updatedAt: hoursAgo(2),
    acceptedAt: null,
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-002",
    token: "orbit-offer-karan",
    fullName: "Karan Malhotra",
    personalEmail: "karan.malhotra@gmail.com",
    phone: "+91 99872 11223",
    department: "Engineering",
    designation: "Frontend Engineer",
    joiningDate: daysFromNow(9, 9),
    employeeId: "EMP012",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-003",
    status: "OFFER_ACCEPTED",
    offer: {
      templateId: "classic",
      content: offerTemplates[0].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(3),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: null,
    },
    createdAt: daysAgo(5),
    updatedAt: hoursAgo(20),
    acceptedAt: hoursAgo(20),
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-003",
    token: "orbit-offer-nisha",
    fullName: "Nisha Verma",
    personalEmail: "nisha.verma@gmail.com",
    phone: "+91 98450 77889",
    department: "Marketing",
    designation: "Growth Marketer",
    joiningDate: daysFromNow(4, 9),
    employeeId: "EMP013",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-010",
    status: "WELCOME_SENT",
    offer: {
      templateId: "warm",
      content: offerTemplates[1].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(6),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: daysAgo(4),
    },
    createdAt: daysAgo(8),
    updatedAt: daysAgo(4),
    acceptedAt: daysAgo(5),
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-004",
    token: "orbit-offer-aditya",
    fullName: "Aditya Rao",
    personalEmail: "aditya.rao@gmail.com",
    phone: "+91 90040 33445",
    department: "Product",
    designation: "Associate Product Manager",
    joiningDate: daysFromNow(21, 9),
    employeeId: "EMP014",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-006",
    status: "ACCOUNT_PENDING",
    offer: {
      templateId: "concise",
      content: offerTemplates[2].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(8),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: daysAgo(6),
    },
    createdAt: daysAgo(10),
    updatedAt: daysAgo(6),
    acceptedAt: daysAgo(7),
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-005",
    token: "orbit-offer-sana",
    fullName: "Sana Iqbal",
    personalEmail: "sana.iqbal@gmail.com",
    phone: "+91 98330 99887",
    department: "Engineering",
    designation: "QA Engineer",
    joiningDate: daysFromNow(12, 9),
    employeeId: "EMP015",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-003",
    status: "PROFILE_SETUP",
    offer: {
      templateId: "classic",
      content: offerTemplates[0].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(12),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: daysAgo(9),
    },
    createdAt: daysAgo(14),
    updatedAt: daysAgo(9),
    acceptedAt: daysAgo(11),
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-006",
    token: "orbit-offer-vikram",
    fullName: "Vikram Joshi",
    personalEmail: "vikram.joshi@gmail.com",
    phone: "+91 98110 66778",
    department: "Engineering",
    designation: "DevOps Engineer",
    joiningDate: daysFromNow(7, 9),
    employeeId: "EMP016",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-003",
    status: "DIGITAL_ID_READY",
    offer: {
      templateId: "classic",
      content: offerTemplates[0].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(17),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: daysAgo(14),
    },
    createdAt: daysAgo(19),
    updatedAt: daysAgo(14),
    acceptedAt: daysAgo(16),
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-007",
    token: "orbit-offer-tara",
    fullName: "Tara Menon",
    personalEmail: "tara.menon@gmail.com",
    phone: "+91 99000 12345",
    department: "People",
    designation: "People Ops Associate",
    joiningDate: daysAgo(3),
    employeeId: "EMP017",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-004",
    status: "ACTIVE",
    offer: {
      templateId: "warm",
      content: offerTemplates[1].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(24),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: daysAgo(20),
    },
    createdAt: daysAgo(27),
    updatedAt: daysAgo(1),
    acceptedAt: daysAgo(22),
    declinedAt: null,
    completedAt: daysAgo(1),
  },
  {
    id: "ob-008",
    token: "orbit-offer-dev",
    fullName: "Dev Patel",
    personalEmail: "dev.patel@gmail.com",
    phone: "+91 90123 55443",
    department: "Marketing",
    designation: "Content Strategist",
    joiningDate: daysFromNow(30, 9),
    employeeId: "EMP018",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-010",
    status: "DRAFT",
    offer: {
      templateId: "classic",
      content: offerTemplates[0].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: null,
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: null,
    },
    createdAt: minutesAgo(38),
    updatedAt: minutesAgo(12),
    acceptedAt: null,
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-009",
    token: "orbit-offer-meghna",
    fullName: "Meghna Shah",
    personalEmail: "meghna.shah@gmail.com",
    phone: "+91 98220 77665",
    department: "Design",
    designation: "Brand Designer",
    joiningDate: daysFromNow(25, 9),
    employeeId: "EMP019",
    role: "employee",
    employmentType: "contract",
    managerId: "emp-002",
    status: "OFFER_DECLINED",
    offer: {
      templateId: "concise",
      content: offerTemplates[2].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(10),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: null,
    },
    createdAt: daysAgo(12),
    updatedAt: daysAgo(8),
    acceptedAt: null,
    declinedAt: daysAgo(8),
    completedAt: null,
  },
  {
    id: "ob-010",
    token: "orbit-offer-arnav",
    fullName: "Arnav Gupta",
    personalEmail: "arnav.gupta@gmail.com",
    phone: "+91 97000 88991",
    department: "Engineering",
    designation: "Backend Engineer",
    joiningDate: daysFromNow(18, 9),
    employeeId: "EMP020",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-003",
    status: "OFFER_SENT",
    offer: {
      templateId: "classic",
      content: offerTemplates[0].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: hoursAgo(5),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: null,
    },
    createdAt: daysAgo(1),
    updatedAt: hoursAgo(5),
    acceptedAt: null,
    declinedAt: null,
    completedAt: null,
  },
  {
    id: "ob-011",
    token: "orbit-offer-neel",
    fullName: "Neel Bhatia",
    personalEmail: "neel.bhatia@gmail.com",
    phone: "+91 99870 22334",
    department: "Product",
    designation: "Business Analyst",
    joiningDate: daysAgo(7),
    employeeId: "EMP021",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-006",
    status: "ACTIVE",
    offer: {
      templateId: "classic",
      content: offerTemplates[0].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(30),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: daysAgo(26),
    },
    createdAt: daysAgo(33),
    updatedAt: daysAgo(4),
    acceptedAt: daysAgo(28),
    declinedAt: null,
    completedAt: daysAgo(4),
  },
  {
    id: "ob-012",
    token: "orbit-offer-zoya",
    fullName: "Zoya Khan",
    personalEmail: "zoya.khan@gmail.com",
    phone: "+91 90045 66778",
    department: "Marketing",
    designation: "Social Media Manager",
    joiningDate: daysAgo(14),
    employeeId: "EMP022",
    role: "employee",
    employmentType: "full-time",
    managerId: "emp-010",
    status: "ACTIVE",
    offer: {
      templateId: "warm",
      content: offerTemplates[1].content,
      emailSubject: defaultOfferEmail.subject,
      emailMessage: defaultOfferEmail.message,
      sentAt: daysAgo(36),
    },
    welcome: {
      subject: defaultWelcomeEmail.subject,
      message: defaultWelcomeEmail.message,
      sentAt: daysAgo(32),
    },
    createdAt: daysAgo(39),
    updatedAt: daysAgo(9),
    acceptedAt: daysAgo(34),
    declinedAt: null,
    completedAt: daysAgo(9),
  },
];
