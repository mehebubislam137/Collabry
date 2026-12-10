import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type { FeedPost, Project, UserProfile, VerificationType } from '../domain/collabryTypes';

export async function syncUserProfileToFirestore(uid: string, email: string, profile: UserProfile): Promise<void> {
  const publicPath = `profiles/${uid}`;
  const privatePath = `usersPrivate/${uid}`;

  const cleanUsername = (profile.username || uid.slice(0, 12))
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 48);

  try {
    const existingPublic = await getDoc(doc(db, 'profiles', uid));
    if (existingPublic.exists()) {
      await updateDoc(doc(db, 'profiles', uid), {
        username: cleanUsername.length >= 2 ? cleanUsername : `u_${cleanUsername}`,
        fullName: profile.fullName.slice(0, 100),
        headline: profile.headline.slice(0, 160),
        bio: profile.bio.slice(0, 1200),
        location: profile.location.slice(0, 100),
        availability: profile.availability,
        visibility: profile.visibility,
        classifications: profile.classifications.slice(0, 8),
        skills: profile.skills.map((s) => s.name.slice(0, 64)).slice(0, 25),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'profiles', uid), {
        uid,
        username: cleanUsername.length >= 2 ? cleanUsername : `u_${cleanUsername}`,
        fullName: profile.fullName.slice(0, 100),
        headline: profile.headline.slice(0, 160),
        bio: profile.bio.slice(0, 1200),
        location: profile.location.slice(0, 100),
        availability: profile.availability,
        visibility: profile.visibility,
        classifications: profile.classifications.slice(0, 8),
        skills: profile.skills.map((s) => s.name.slice(0, 64)).slice(0, 25),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  try {
    const existingPrivate = await getDoc(doc(db, 'usersPrivate', uid));
    if (existingPrivate.exists()) {
      await updateDoc(doc(db, 'usersPrivate', uid), {
        messagingPrivacy: profile.messagingPrivacy,
        accountStatus: 'ACTIVE',
        consentAnalytics: true,
        consentMarketing: false,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'usersPrivate', uid), {
        uid,
        email: email.slice(0, 254),
        messagingPrivacy: profile.messagingPrivacy,
        accountStatus: 'ACTIVE',
        consentAnalytics: true,
        consentMarketing: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function persistPostToFirestore(uid: string, post: FeedPost): Promise<void> {
  const path = `posts/${post.id}`;
  try {
    await setDoc(doc(db, 'posts', post.id), {
      authorId: uid,
      authorName: post.authorName.slice(0, 100),
      category: post.category.slice(0, 48),
      visibility: post.visibility,
      content: post.content.slice(0, 3000),
      reactionCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistProjectToFirestore(uid: string, project: Project): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    await setDoc(doc(db, 'projects', project.id), {
      ownerId: uid,
      title: project.title.slice(0, 120),
      summary: project.summary.slice(0, 1200),
      category: project.category.slice(0, 64),
      visibility: project.visibility,
      status: project.status,
      technologies: project.technologies.map((t) => t.slice(0, 64)).slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'projects', project.id, 'members', uid), {
      userId: uid,
      projectId: project.id,
      role: 'OWNER',
      status: 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistVerificationToFirestore(
  uid: string,
  verificationId: string,
  type: VerificationType,
  evidenceSummary: string,
): Promise<void> {
  const path = `verifications/${verificationId}`;
  try {
    await setDoc(doc(db, 'verifications', verificationId), {
      userId: uid,
      type,
      evidenceSummary: evidenceSummary.slice(0, 600),
      status: 'PENDING',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadUserPostsFromFirestore(uid: string): Promise<FeedPost[]> {
  const path = 'posts';
  try {
    const q = query(collection(db, path), where('authorId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorId || uid),
        authorName: String(data.authorName || 'Collabry Member'),
        authorHeadline: 'Verified Collabry Builder',
        category: (data.category || 'GENERAL') as FeedPost['category'],
        visibility: (data.visibility || 'PUBLIC') as FeedPost['visibility'],
        content: String(data.content || ''),
        hashtags: [],
        reactions: { LIKE: [], CELEBRATE: [], SUPPORT: [], INSIGHTFUL: [], INTERESTING: [] },
        comments: [],
        bookmarkedBy: [],
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
