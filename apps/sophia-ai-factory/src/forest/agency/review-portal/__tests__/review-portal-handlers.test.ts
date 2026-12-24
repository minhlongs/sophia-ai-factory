import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { VideoReviewPayload, FeedbackComment } from '@/seed/types/agency-multitenancy';

const mockPostReviewCommentRequest = vi.fn();
const mockPostReviewDecisionRequest = vi.fn();
const mockUseReviewPortalStateBase = vi.fn();

vi.mock('../review-portal-api', () => ({
  postReviewCommentRequest: (...args: unknown[]) => mockPostReviewCommentRequest(...args),
  postReviewDecisionRequest: (...args: unknown[]) => mockPostReviewDecisionRequest(...args),
}));

vi.mock('../review-portal-state-helpers', () => ({
  useReviewPortalStateBase: (...args: unknown[]) => mockUseReviewPortalStateBase(...args),
}));

import { handleAddComment, handleDecision } from '../review-portal-handlers';
import { useReviewPortalState } from '../use-review-portal-state';

const sampleReview: VideoReviewPayload = {
  token: 'tok-123',
  videoId: 'vid-1',
  videoTitle: 'Affiliate Short',
  videoUrl: 'https://cdn.example.com/v.mp4',
  status: 'PENDING_REVIEW',
  comments: [],
} as unknown as VideoReviewPayload;

describe('review-portal-handlers and useReviewPortalState', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ignores blank comments', async () => {
    const setIsSubmittingComment = vi.fn();
    await handleAddComment({
      review: sampleReview,
      authorName: '',
      commentText: '   ',
      pinTimestamp: false,
      currentTimeSec: 12,
      isVi: false,
      setComments: vi.fn(),
      setCommentText: vi.fn(),
      setFeedbackSuccess: vi.fn(),
      setErrorMessage: vi.fn(),
      setIsSubmittingComment,
    });
    expect(setIsSubmittingComment).not.toHaveBeenCalled();
  });

  it('submits a pinned comment and resets input on success', async () => {
    mockPostReviewCommentRequest.mockResolvedValueOnce(undefined);
    let comments: FeedbackComment[] = [];
    const setComments = vi.fn((updater: (prev: FeedbackComment[]) => FeedbackComment[]) => {
      comments = updater(comments);
    });
    const setCommentText = vi.fn();
    const setFeedbackSuccess = vi.fn();
    const setErrorMessage = vi.fn();
    const setIsSubmittingComment = vi.fn();

    await handleAddComment({
      review: sampleReview,
      authorName: '',
      commentText: 'Great hook!',
      pinTimestamp: true,
      currentTimeSec: 5,
      isVi: true,
      setComments,
      setCommentText,
      setFeedbackSuccess,
      setErrorMessage,
      setIsSubmittingComment,
    });

    expect(comments).toHaveLength(1);
    expect(comments[0]).toMatchObject({ author: 'Khách hàng', comment: 'Great hook!', timestampSec: 5 });
    expect(setCommentText).toHaveBeenCalledWith('');
    expect(setFeedbackSuccess).toHaveBeenCalledWith('Đã gửi góp ý thành công!');
    expect(setIsSubmittingComment).toHaveBeenLastCalledWith(false);
  });

  it('sets error message when comment submission fails', async () => {
    mockPostReviewCommentRequest.mockRejectedValueOnce(new Error('Network down'));
    const setErrorMessage = vi.fn();

    await handleAddComment({
      review: sampleReview,
      authorName: 'CEO',
      commentText: 'Fix caption',
      pinTimestamp: false,
      currentTimeSec: 0,
      isVi: false,
      setComments: vi.fn(),
      setCommentText: vi.fn(),
      setFeedbackSuccess: vi.fn(),
      setErrorMessage,
      setIsSubmittingComment: vi.fn(),
    });

    expect(setErrorMessage).toHaveBeenCalledWith('Network down');
  });

  it('approves review and appends decision note comment', async () => {
    mockPostReviewDecisionRequest.mockResolvedValueOnce(undefined);
    let currentReview = sampleReview;
    let comments: FeedbackComment[] = [];

    await handleDecision({
      review: sampleReview,
      decision: 'approve',
      decisionNote: 'Ship it!',
      authorName: '',
      isVi: false,
      setReview: (updater) => { currentReview = updater(currentReview); },
      setComments: (updater) => { comments = updater(comments); },
      setActiveModal: vi.fn(),
      setDecisionNote: vi.fn(),
      setErrorMessage: vi.fn(),
      setIsSubmittingDecision: vi.fn(),
    });

    expect(currentReview.status).toBe('APPROVED');
    expect(comments).toHaveLength(1);
    expect(comments[0]).toMatchObject({ author: 'Client Approver', comment: 'Ship it!' });
  });

  it('handles decision request failure', async () => {
    mockPostReviewDecisionRequest.mockRejectedValueOnce('Decision rejected');
    const setErrorMessage = vi.fn();

    await handleDecision({
      review: sampleReview,
      decision: 'request_changes',
      decisionNote: '',
      authorName: 'Reviewer',
      isVi: true,
      setReview: vi.fn(),
      setComments: vi.fn(),
      setActiveModal: vi.fn(),
      setDecisionNote: vi.fn(),
      setErrorMessage,
      setIsSubmittingDecision: vi.fn(),
    });

    expect(setErrorMessage).toHaveBeenCalledWith('Decision rejected');
  });

  it('wires useReviewPortalState wrappers to handlers', async () => {
    mockPostReviewCommentRequest.mockResolvedValueOnce(undefined);
    mockPostReviewDecisionRequest.mockResolvedValueOnce(undefined);
    mockUseReviewPortalStateBase.mockReturnValue({
      authorName: 'Founder',
      commentText: 'Looks good',
      pinTimestamp: false,
      currentTimeSec: 3,
      isVi: false,
      decisionNote: 'Approved',
      setComments: vi.fn(),
      setCommentText: vi.fn(),
      setFeedbackSuccess: vi.fn(),
      setErrorMessage: vi.fn(),
      setIsSubmittingComment: vi.fn(),
      setReview: vi.fn(),
      setActiveModal: vi.fn(),
      setDecisionNote: vi.fn(),
      setIsSubmittingDecision: vi.fn(),
    });

    const state = useReviewPortalState({ review: sampleReview } as Parameters<typeof useReviewPortalState>[0]);
    state.handleAddComment({} as React.FormEvent);
    await state.handleDecision('approve');

    expect(mockPostReviewCommentRequest).toHaveBeenCalledOnce();
    expect(mockPostReviewDecisionRequest).toHaveBeenCalledOnce();
  });
});
