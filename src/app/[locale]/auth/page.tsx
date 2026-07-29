import { redirect } from 'next/navigation';

/**
 * The live site has one combined sign-in / sign-up page at /{locale}/auth, while this
 * app still has separate /login and /register screens. Holding the public URL here
 * keeps every call to action on the marketing pages landing somewhere real; merging
 * the two forms into this route is a follow-up.
 */
export default function AuthPage() {
  redirect('/login');
}
