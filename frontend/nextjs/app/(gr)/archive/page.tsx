import type { Metadata } from 'next';
import ArchiveScreen from '../_components/ArchiveScreen';

export const metadata: Metadata = { title: 'Archive · FactByte' };

export default function Page() {
  return <ArchiveScreen />;
}
