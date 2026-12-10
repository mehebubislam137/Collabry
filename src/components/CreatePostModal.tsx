import React, { useEffect, useState } from 'react';
import { useCollabry } from '../context/CollabryContext';
import type { PostCategory, PostVisibility } from '../domain/collabryTypes';
import { Avatar, Button, Field, Input, Modal, Select, Textarea } from './ui';

const CATEGORIES: Array<{ id: PostCategory; label: string }> = [
  { id: 'PROJECT_COLLABORATION', label: 'Project Collaboration' },
  { id: 'PROJECT_SHOWCASE', label: 'Project Showcase' },
  { id: 'KNOWLEDGE_SHARING', label: 'Knowledge Sharing' },
  { id: 'ACHIEVEMENT', label: 'Achievement' },
  { id: 'LEARNING_JOURNEY', label: 'Learning Journey' },
  { id: 'CAREER_UPDATE', label: 'Career Update' },
  { id: 'DISCUSSION', label: 'Discussion' },
  { id: 'QUESTION', label: 'Question' },
  { id: 'JOB_OPPORTUNITY', label: 'Job Opportunity' },
  { id: 'INTERNSHIP_OPPORTUNITY', label: 'Internship Opportunity' },
  { id: 'HACKATHON_EVENT', label: 'Hackathon / Event' },
  { id: 'GENERAL', label: 'General' },
];

export function CreatePostModal() {
  const {
    createPostModalOpen,
    createPostDefaults,
    closeCreatePostModal,
    currentUser,
    projects,
    publishPost,
    setActiveNav,
  } = useCollabry();

  const [category, setCategory] = useState<PostCategory>('PROJECT_COLLABORATION');
  const [visibility, setVisibility] = useState<PostVisibility>('PUBLIC');
  const [projectId, setProjectId] = useState<string>('');
  const [content, setContent] = useState('');
  const [hashtagsRaw, setHashtagsRaw] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (createPostModalOpen) {
      setCategory(createPostDefaults.category || 'PROJECT_COLLABORATION');
      setProjectId(createPostDefaults.projectId || projects[0]?.id || '');
      setVisibility('PUBLIC');
      setContent('');
      setHashtagsRaw('');
      setError(null);
    }
  }, [createPostModalOpen, createPostDefaults, projects]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      setError('Write a brief update or collaboration call before publishing.');
      return;
    }
    if (trimmed.length < 12) {
      setError('Add a bit more context (at least 12 characters) so collaborators can respond.');
      return;
    }

    const hashtags = hashtagsRaw
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#/, '').trim())
      .filter(Boolean);

    publishPost({
      content: trimmed,
      category,
      visibility,
      hashtags: hashtags.length > 0 ? hashtags : ['Collabry'],
      projectId: projectId || undefined,
    });
    setActiveNav('feed');
    closeCreatePostModal();
  };

  return (
    <Modal
      open={createPostModalOpen}
      onClose={closeCreatePostModal}
      title="Create post"
      description="Share a project collaboration call, technical milestone, or career update with the feed."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="flex items-center gap-3 pb-3 border-b border-[var(--border)]">
          <Avatar name={currentUser.fullName} src={currentUser.avatarUrl} size="md" />
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-[var(--foreground)] truncate">
              {currentUser.fullName}
            </p>
            <p className="text-[12px] text-[var(--muted-foreground)] truncate">
              {currentUser.headline}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Category" htmlFor="modal-post-category" required>
            <Select
              id="modal-post-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as PostCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Visibility" htmlFor="modal-post-visibility" required>
            <Select
              id="modal-post-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as PostVisibility)}
            >
              <option value="PUBLIC">Public (visible to guests)</option>
              <option value="CONNECTIONS">Connections only</option>
              <option value="FOLLOWERS">Followers only</option>
              <option value="PRIVATE">Private draft</option>
            </Select>
          </Field>
        </div>

        <Field
          label="Linked project (optional)"
          htmlFor="modal-post-project"
          hint="Linking a project attaches context and surfaces the post under Project Collaboration Info."
        >
          <Select
            id="modal-post-project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">No linked project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Post content" htmlFor="modal-post-content" required error={error || undefined}>
          <Textarea
            id="modal-post-content"
            rows={4}
            value={content}
            hasError={Boolean(error)}
            onChange={(e) => {
              setContent(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              category === 'PROJECT_COLLABORATION'
                ? 'Describe the role, required skills, expected timeline, and how collaborators should apply...'
                : 'Share a project showcase, technical lesson, or milestone update...'
            }
          />
        </Field>

        <Field
          label="Topics / hashtags"
          htmlFor="modal-post-tags"
          hint="Separate topics with commas or spaces (e.g. TypeScript, Collaboration, Systems)."
        >
          <Input
            id="modal-post-tags"
            value={hashtagsRaw}
            onChange={(e) => setHashtagsRaw(e.target.value)}
            placeholder="TypeScript, Collaboration, Backend"
          />
        </Field>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
          <Button type="button" variant="secondary" size="sm" onClick={closeCreatePostModal}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm">
            Publish post
          </Button>
        </div>
      </form>
    </Modal>
  );
}
