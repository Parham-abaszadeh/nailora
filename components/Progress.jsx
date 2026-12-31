'use client';
import { usePending } from '../lib/client';

export default function Progress() {
  return usePending() ? <div className="progress" aria-hidden="true" /> : null;
}
