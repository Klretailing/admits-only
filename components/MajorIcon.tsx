import { Ico, AirplaneTilt, Bank, Brain, Broadcast, ChartPie, ChartLineUp, Coins, Desktop, Dna, FirstAid, GearSix, Gavel, Kanban, Palette, GraduationCap, type PhosphorIcon } from './icons';
import { categoryConfig } from '../lib/careerRoadmaps';

/* One icon per major on the Career Roadmap, on a tile in its field's colour. */
const ICONS: Record<string, PhosphorIcon> = {
  cs: Desktop, engineering: GearSix, business: ChartPie, biology: Dna, nursing: FirstAid, psychology: Brain,
  economics: ChartLineUp, polisci: Bank, communications: Broadcast, 'art-design': Palette, finance: Coins,
  management: Kanban, aviation: AirplaneTilt, law: Gavel,
};

export default function MajorIcon({ id, category, size = 20, className = 'w-10 h-10 rounded-[12px]' }: { id: string; category: string; size?: number; className?: string }) {
  return <span className={`home-tile tone-${categoryConfig[category]?.tone || 'sky'} ${className}`}><Ico icon={ICONS[id] || GraduationCap} size={size} /></span>;
}
