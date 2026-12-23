// src/types/index.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Exact public paths and their sub-routes.
 * Matching is segment-aware: `/courses` is public but `/coursesX` is not.
 */
const PUBLIC_PATHS = [
  '/login',
  '/signup',
  '/forgot-password',
  '/auth/login',
  '/auth/signup',
  '/courses',
  '/certificates',
];

/**
 * Routes that require authentication.
 * Any path that starts with one of these prefixes (or equals it) is protected.
 */
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/checkout',
  '/notifications',
  '/gift',
  '/settings',
];

/** Returns true when the path is public (exact match or sub-route). */
function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + '/'),
  );
}

/** Returns true when the path requires the user to be authenticated. */
function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + '/'),
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Root and public paths need no auth check.
  if (pathname === '/' || isPublicPath(pathname)) return NextResponse.next();

  const token = request.cookies.get('hamplard_token')?.value;

  if (!token && isProtectedPath(pathname)) {
    const url = new URL('/login', request.url);
    url.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon|public).*)'],
};

export type UserRole = "STUDENT" | "INSTRUCTOR" | "ADMIN";

export type CourseStatus =
  | "DRAFT"
  | "PENDING"
  | "ACTIVE"
  | "PAUSED"
  | "ARCHIVED";

export type EnrollmentStatus = "ACTIVE" | "COMPLETED" | "REFUNDED";

export type AssignmentStatus =
  | "PENDING"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED";

export type LessonType = "VIDEO" | "TEXT" | "QUIZ" | "ASSIGNMENT";

export type QuizType =
  | 'multiple_choice'
  | 'multi_select'
  | 'true_false'
  | 'short_answer';

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestion {
  id: string;
  type: QuizType;
  question: string;
  options?: QuizOption[];
  /** Expected text for `short_answer` questions (compared case-insensitively). */
  correctAnswer?: string;
  explanation?: string;
}

export interface User {
  id: string;
  stellarAddress: string;
  email: string | null;
  name: string | null;
  bio: string | null;
  avatarUrl: string | null;
  payoutMethod?: string | null;
  role: UserRole;
  isVerified: boolean;
  createdAt: string;
  /** Instructor payout method, when one has been saved. */
  payoutMethod?: PayoutMethod | null;
}

/** How an instructor receives payouts. */
export type PayoutMethod = 'stellar' | 'bank';

/** Available quality levels for a lesson's video */
export type VideoQualityLevel = "auto" | "1080p" | "720p" | "480p" | "360p";

/** Per-resolution source URLs attached to a lesson (all optional) */
export interface VideoQualities {
  "1080p"?: string;
  "720p"?: string;
  "480p"?: string;
  "360p"?: string;
}

export interface Material {
  id: string;
  lessonId: string;
  name: string;
  quantity: number;
  unit: string;
  purchaseUrl: string | null;
}

export interface LessonStep {
  id: string;
  lessonId?: string;
  stepNumber?: number;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  timestamp?: number | null; // seconds
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  description: string | null;
  type: LessonType;
  videoUrl: string | null;
  videoDuration: number | null; // seconds
  content: string | null;
  resourceUrl: string | null;
  quiz?: QuizQuestion[] | null;
  position: number;
  isFree: boolean;
  materials?: Material[];
  /** Optional per-resolution URLs. When absent only 'auto' is available. */
  videoQualities?: VideoQualities;
  steps?: LessonStep[] | null;
}

export type ModuleUnlockRule = 'immediate' | 'prerequisite' | 'date';

export interface CourseModule {
  id: string;
  courseId: string;
  title: string;
  position: number;
  lessons: Lesson[];
  unlockRule?: ModuleUnlockRule;
  prerequisiteModuleId?: string | null;
  releaseDate?: string | null;
}

// ── Course outcomes & skills (Issue #485) ──────────────────────────────────

/**
 * A concrete thing the learner finishes during a practical course,
 * e.g. "Sew a fitted dress".
 */
export interface CourseOutcome {
  id: string;
  /** Outcome headline, phrased as a finished project ("Sew a fitted dress"). */
  title: string;
  /** Short supporting sentence explaining the project. */
  description?: string | null;
  /** Photo of the finished project. Null renders a neutral placeholder tile. */
  imageUrl?: string | null;
}

export interface Course {
  id: string;
  instructorAddress: string;
  title: string;
  description: string | null;
  category: string;
  level: string;
  language: string;
  thumbnailUrl: string | null;
  previewVideoUrl: string | null;
  price: number;
  platformFeePercent: number;
  status: CourseStatus;
  totalLessons: number;
  totalHours?: number;
  totalLectures?: number;
  hasCertificate?: boolean;
  totalDuration: number;
  totalEnrollments: number;
  totalRevenue: number;
  txHash: string | null;
  approvedAt: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  instructor: {
    id?: string;
    name: string | null;
    stellarAddress?: string;
    avatarUrl?: string | null;
    bio?: string | null;
  };
  modules: CourseModule[];
  _count: { enrollments: number };
  rating?: number;
  reviewCount?: number;
  originalPrice?: number;
  badge?: "bestseller" | "new" | "hot";
  /** Finished projects the learner walks away with — powers the outcomes grid. */
  outcomes?: CourseOutcome[];
  /** Skills the course builds — powers the skills checklist. */
  skills?: string[];
}

export interface InstructorStats {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
  courses: Course[];
}

export interface RevenuePoint {
  month: string;
  revenue: number;
  date: string;
  /** Expected hours of study per week. */
  hoursPerWeek?: number | null;
  /** Expected course length in weeks. */
  durationWeeks?: number | null;
  /** Total content length in hours (returned with bundle courses). */
  totalHours?: number;
  /** Total number of lectures (returned with bundle courses). */
  totalLectures?: number;
  /** Whether the course awards a certificate (returned with bundle courses). */
  hasCertificate?: boolean;
}

export interface LessonProgress {
  id: string;
  enrollmentId: string;
  lessonId: string;
  completed: boolean;
  watchedSecs: number;
  completedAt: string | null;
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  amountPaid: number;
  txHash: string | null;
  status: EnrollmentStatus;
  progressPercent: number;
  completedAt: string | null;
  enrolledAt: string;
  course: Course;
  lessonProgress: LessonProgress[];
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  submissionUrl: string | null;
  notes: string | null;
  status: AssignmentStatus;
  feedback: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface Certificate {
  id: string;
  studentId: string;
  courseId: string;
  courseTitle: string;
  instructorAddress: string;
  txHash: string | null;
  isRevoked: boolean;
  issuedAt: string;
  student?: { name: string | null; stellarAddress: string };
  course?: { title: string; instructor?: { name: string | null } };
}

export interface CertificateVerifyResult {
  valid: boolean;
  certificate: Certificate;
  reason?: string;
}

export interface CertificateVerification {
  certificate?: Certificate;
  valid: boolean;
  reason?: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
}

export interface Announcement {
  id: string;
  courseId: string;
  courseTitle: string;
  subject: string;
  message: string;
  deliveryCount: number;
  status?: "draft" | "scheduled" | "published";
  scheduledFor?: string | null;
  createdAt: string;
}

/** A card the learner saved for future checkouts. Card details never leave Stripe. */
export interface SavedPaymentMethod {
  /** Stripe PaymentMethod id (`pm_…`). */
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
  createdAt: string;
}

// ── Orders ─────────────────────────────────────────────────────────

export type OrderStatus = 'COMPLETED' | 'PENDING' | 'REFUNDED' | 'FAILED';

/** One row of the learner's purchase history. Amounts are in cents. */
export interface Order {
  id: string;
  date: string;
  courses: string[];
  amount: number;
  paymentMethod: string;
  status: OrderStatus;
}

/** A single order with its receipt details. Amounts are in cents. */
export interface OrderDetail {
  id: string;
  date: string;
  courses: Array<{ title: string; price: number }>;
  subtotal: number;
  tax: number;
  total: number;
  paymentMethod: string;
  status: OrderStatus;
  buyerName: string;
  buyerEmail: string;
}

export interface CreateOrderPayload {
  courseIds: string[];
  totalCents: number;
  /** Card / wallet payments. */
  paymentMethodId?: string;
  /** Mobile money payments. */
  mobileMoneyTransactionId?: string;
  promoCode?: string;
}

export interface ApiMessage {
  message?: string;
  error?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface Category {
  name: string;
  count: number;
}

// ── Instructor profile ─────────────────────────────────────────────

/**
 * A public instructor profile.
 *
 * The API does not expose every field on every surface, so most of them are
 * nullable: the UI renders whatever is present and hides the rest.
 */
export interface Instructor {
  /** Stable identifier — the user id when known, otherwise the wallet address. */
  id: string;
  name: string;
  avatarUrl: string | null;
  /** One-line speciality shown under the name, e.g. "Master Tailor · Lagos". */
  headline: string | null;
  bio: string | null;
  /** City/country the instructor teaches from. */
  location: string | null;
  /** External links. */
  website: string | null;
  twitter: string | null;
  linkedin: string | null;
  instagram: string | null;
  /** Wallet address the instructor teaches under. */
  stellarAddress: string | null;
  /** Main teaching category, e.g. "Tailoring". */
  category: string | null;
  /** Average rating across the instructor's courses (0–5). */
  rating: number;
  /** How many reviews the average is based on. */
  reviewCount: number;
  /** Learners enrolled across the instructor's courses. */
  totalStudents: number;
  /** Number of published courses. */
  totalCourses: number;
}

/** An instructor profile together with their courses and reviews. */
export interface InstructorProfile extends Instructor {
  courses: Course[];
  reviews: Review[];
}

/** Sort orders offered by the instructors directory. */
export type InstructorSort = "rated" | "popular" | "courses";

// ── Review & Rating ────────────────────────────────────────────────

export type ReviewSortOption =
  | "most_recent"
  | "most_helpful"
  | "highest_rated"
  | "lowest_rated";

export interface InstructorReply {
  /** Instructor's display name */
  name: string;
  /** Instructor avatar URL */
  avatarUrl: string | null;
  /** Reply body text */
  text: string;
  /** ISO timestamp of the reply */
  repliedAt: string;
}

export interface Review {
  id: string;
  courseId: string;
  /** Author display name */
  authorName: string;
  /** Author avatar URL — null falls back to initials avatar */
  authorAvatarUrl: string | null;
  /** 1–5 integer star rating */
  rating: number;
  /** Review body text */
  text: string;
  /** ISO timestamp */
  createdAt: string;
  /** Number of "helpful" votes */
  helpfulVotes: number;
  /** Whether the current viewer has voted this helpful */
  viewerVoted?: boolean;
  /** Optional instructor reply nested under this review */
  instructorReply?: InstructorReply;
}

export interface RatingDistribution {
  /** Star value (1–5) */
  stars: number;
  /** Number of reviews with this star value */
  count: number;
}

// ── Lesson Q&A ────────────────────────────────────────────────────

export type QnaSortOption = "most_recent" | "most_upvoted";
export type QnaFilterOption = "all" | "mine" | "unanswered";

export interface QnaReply {
  id: string;
  authorName: string;
  authorAvatarUrl: string | null;
  /** Distinguishes instructor replies so they can carry a badge */
  isInstructor: boolean;
  text: string;
  /** ISO timestamp */
  createdAt: string;
}

export interface QnaQuestion {
  id: string;
  lessonId?: string;
  authorName: string;
  authorAvatarUrl: string | null;
  /** Whether the current viewer authored this question — powers "My Questions" */
  isViewerAuthor?: boolean;
  title: string;
  body: string;
  /** ISO timestamp */
  createdAt: string;
  upvotes: number;
  /** Whether the current viewer has upvoted this question */
  viewerUpvoted?: boolean;
  replies: QnaReply[];
}

// ── Bundles ───────────────────────────────────────────────────────────────

export interface Bundle {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  totalValue: number; // sum of individual course prices
  bundlePrice: number; // discounted price
  courses: Course[];
  relatedBundles?: BundleSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface BundleSummary {
  id: string;
  slug: string;
  title: string;
  thumbnailUrl: string | null;
  bundlePrice: number;
  totalValue: number;
  courseCount: number;
}

// ── Gift ─────────────────────────────────────────────────────────────────

export type GiftStatus = 'PENDING' | 'CLAIMED' | 'EXPIRED';

export interface Gift {
  id: string;
  courseId: string;
  senderEmail: string | null;
  recipientEmail: string;
  message: string | null;
  deliveryDate: string;
  claimToken: string;
  status: GiftStatus;
  claimedAt: string | null;
  createdAt: string;
  course?: Course;
}

// ── Leaderboard ───────────────────────────────────────────────────────────

export type LeaderboardPeriod = 'week' | 'month' | 'all';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string | null;
  avatarUrl: string | null;
  coursesCompleted: number;
  hoursLearned: number;
  streakDays: number;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  currentUser: LeaderboardEntry | null;
  period: LeaderboardPeriod;
}

// ── Instructor Student Analytics ─────────────────────────────────────────

export interface StudentEnrollmentRow {
  studentId: string;
  studentName: string | null;
  studentEmail: string | null;
  studentAvatarUrl: string | null;
  courseId: string;
  courseTitle: string;
  enrolledAt: string;
  progressPercent: number;
  lastActiveAt: string | null;
}

export interface LessonProgressDetail {
  lessonId: string;
  lessonTitle: string;
  completed: boolean;
  watchedSecs: number;
  completedAt: string | null;
}

export interface StudentDetail {
  studentId: string;
  studentName: string | null;
  studentEmail: string | null;
  studentAvatarUrl: string | null;
  enrollments: Array<{
    courseId: string;
    courseTitle: string;
    enrolledAt: string;
    progressPercent: number;
    lessonProgress: LessonProgressDetail[];
  }>;
}

export interface InstructorStats {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
  courses: Course[];
}

// ── Assignments ───────────────────────────────────────────────────────
export type StudentAssignmentStatus = 'todo' | 'submitted' | 'reviewed';

export interface StudentAssignment {
  id: string;
  title: string;
  course: string;
  courseId: string;
  lessonId: string;
  dueDate?: string;
  status: StudentAssignmentStatus;
  grade?: number;
}

// ── Promo Codes ───────────────────────────────────────────────────────
export interface PromoCode {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  expiryDate: string;
  maxUses: number;
  currentUses: number;
  isActive: boolean;
  createdAt: string;
}

// ── Achievements & Badges ─────────────────────────────────────────
export interface Achievement {
  id: string;
  title: string;
  description: string;
  criteria: string;
  icon: string;
  category: 'learning' | 'streak' | 'certificates' | 'community';
  earned: boolean;
  earnedAt?: string | null;
  progress?: number;
  rarity?: 'common' | 'rare' | 'epic' | 'legendary';
}

// ── Student Messages ──────────────────────────────────────────────
export interface MessageAttachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size?: number;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string | null;
  senderRole: 'STUDENT' | 'INSTRUCTOR';
  content: string;
  attachments?: MessageAttachment[];
  createdAt: string;
  read: boolean;
}

export interface Conversation {
  id: string;
  participantId: string;
  participantName: string;
  participantAvatar?: string | null;
  participantRole: 'STUDENT' | 'INSTRUCTOR';
  courseId?: string;
  courseTitle?: string;
  lastMessage?: DirectMessage;
  unreadCount: number;
  updatedAt: string;
}

// ── Student Project Showcase Gallery (Issue #400) ──────────────────────────

export interface ShowcaseComment {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  userAvatar?: string | null;
  content: string;
  createdAt: string;
}

export interface ShowcaseProject {
  id: string;
  courseId: string;
  courseTitle?: string;
  studentId: string;
  studentName: string;
  studentAvatar?: string | null;
  title: string;
  description: string;
  imageUrl: string;
  additionalImages?: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  likesCount: number;
  hasLiked?: boolean;
  commentsCount: number;
  comments?: ShowcaseComment[];
  assignmentId?: string;
  createdAt: string;
}

export interface SubmitShowcasePayload {
  courseId: string;
  assignmentId?: string;
  title: string;
  description: string;
  imageUrl: string;
  studentName?: string;
}

// ── Live Sessions (Issue #402) ─────────────────────────────────────────────

export interface LiveSession {
  id: string;
  courseId?: string;
  courseTitle?: string;
  title: string;
  description: string;
  instructorName: string;
  instructorAvatar?: string | null;
  scheduledAt: string; // ISO 8601 string
  durationMinutes: number;
  joinUrl?: string;
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
  registeredCount?: number;
  isRegistered?: boolean;
}

export interface LiveSessionRecording {
  id: string;
  sessionId: string;
  title: string;
  description: string;
  instructorName: string;
  instructorAvatar?: string | null;
  recordedAt: string;
  durationMinutes: number;
  videoUrl: string;
  /** WebVTT captions file, when the recording has one. */
  captionsUrl?: string | null;
  thumbnailUrl?: string | null;
  viewsCount?: number;
}

