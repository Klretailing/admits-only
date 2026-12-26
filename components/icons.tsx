/* The icon vocabulary: Phosphor (MIT), duotone weight, one import per icon
   so a page only ships the icons it uses.

   Duotone icons have an outline plus a soft fill layer. In the notebook the
   fill layer is a highlighter: give an icon a `tone` and its fill becomes
   that pastel (styles/notebook.css, `.ico`), like a word marked in a
   planner. Without a tone the fill is a faint wash of the icon's own colour.
   Navigation uses this to colour only the page you are on. */
import type { Icon as PhosphorIcon } from '@phosphor-icons/react/dist/lib/types';

export { AirplaneTilt } from '@phosphor-icons/react/dist/csr/AirplaneTilt';
export { Bank } from '@phosphor-icons/react/dist/csr/Bank';
export { Brain } from '@phosphor-icons/react/dist/csr/Brain';
export { Broadcast } from '@phosphor-icons/react/dist/csr/Broadcast';
export { ChartPie } from '@phosphor-icons/react/dist/csr/ChartPie';
export { Coins } from '@phosphor-icons/react/dist/csr/Coins';
export { Desktop } from '@phosphor-icons/react/dist/csr/Desktop';
export { Dna } from '@phosphor-icons/react/dist/csr/Dna';
export { FirstAid } from '@phosphor-icons/react/dist/csr/FirstAid';
export { Gavel } from '@phosphor-icons/react/dist/csr/Gavel';
export { Kanban } from '@phosphor-icons/react/dist/csr/Kanban';
export { Palette } from '@phosphor-icons/react/dist/csr/Palette';
export { ArrowSquareOut } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
export { BookOpenText } from '@phosphor-icons/react/dist/csr/BookOpenText';
export { CalendarBlank } from '@phosphor-icons/react/dist/csr/CalendarBlank';
export { CalendarCheck } from '@phosphor-icons/react/dist/csr/CalendarCheck';
export { CalendarDots } from '@phosphor-icons/react/dist/csr/CalendarDots';
export { CalendarPlus } from '@phosphor-icons/react/dist/csr/CalendarPlus';
export { ChartBar } from '@phosphor-icons/react/dist/csr/ChartBar';
export { ChartLineUp } from '@phosphor-icons/react/dist/csr/ChartLineUp';
export { ChatCircleDots } from '@phosphor-icons/react/dist/csr/ChatCircleDots';
export { ChatsCircle } from '@phosphor-icons/react/dist/csr/ChatsCircle';
export { ClipboardText } from '@phosphor-icons/react/dist/csr/ClipboardText';
export { Clock } from '@phosphor-icons/react/dist/csr/Clock';
export { Compass } from '@phosphor-icons/react/dist/csr/Compass';
export { CreditCard } from '@phosphor-icons/react/dist/csr/CreditCard';
export { CurrencyDollar } from '@phosphor-icons/react/dist/csr/CurrencyDollar';
export { EnvelopeSimple } from '@phosphor-icons/react/dist/csr/EnvelopeSimple';
export { FileText } from '@phosphor-icons/react/dist/csr/FileText';
export { Gauge } from '@phosphor-icons/react/dist/csr/Gauge';
export { GearSix } from '@phosphor-icons/react/dist/csr/GearSix';
export { Globe } from '@phosphor-icons/react/dist/csr/Globe';
export { GraduationCap } from '@phosphor-icons/react/dist/csr/GraduationCap';
export { IdentificationCard } from '@phosphor-icons/react/dist/csr/IdentificationCard';
export { Key } from '@phosphor-icons/react/dist/csr/Key';
export { Lightbulb } from '@phosphor-icons/react/dist/csr/Lightbulb';
export { Lightning } from '@phosphor-icons/react/dist/csr/Lightning';
export { LinkSimple } from '@phosphor-icons/react/dist/csr/LinkSimple';
export { List } from '@phosphor-icons/react/dist/csr/List';
export { ListChecks } from '@phosphor-icons/react/dist/csr/ListChecks';
export { MapPin } from '@phosphor-icons/react/dist/csr/MapPin';
export { MapTrifold } from '@phosphor-icons/react/dist/csr/MapTrifold';
export { Moon } from '@phosphor-icons/react/dist/csr/Moon';
export { Newspaper } from '@phosphor-icons/react/dist/csr/Newspaper';
export { NotePencil } from '@phosphor-icons/react/dist/csr/NotePencil';
export { Path } from '@phosphor-icons/react/dist/csr/Path';
export { PenNib } from '@phosphor-icons/react/dist/csr/PenNib';
export { Plus } from '@phosphor-icons/react/dist/csr/Plus';
export { Question } from '@phosphor-icons/react/dist/csr/Question';
export { Scales } from '@phosphor-icons/react/dist/csr/Scales';
export { ShieldCheck } from '@phosphor-icons/react/dist/csr/ShieldCheck';
export { SignOut } from '@phosphor-icons/react/dist/csr/SignOut';
export { Sparkle } from '@phosphor-icons/react/dist/csr/Sparkle';
export { SquaresFour } from '@phosphor-icons/react/dist/csr/SquaresFour';
export { Stack } from '@phosphor-icons/react/dist/csr/Stack';
export { Storefront } from '@phosphor-icons/react/dist/csr/Storefront';
export { Student } from '@phosphor-icons/react/dist/csr/Student';
export { Sun } from '@phosphor-icons/react/dist/csr/Sun';
export { Table } from '@phosphor-icons/react/dist/csr/Table';
export { TextAlignLeft } from '@phosphor-icons/react/dist/csr/TextAlignLeft';
export { TrendUp } from '@phosphor-icons/react/dist/csr/TrendUp';
export { User } from '@phosphor-icons/react/dist/csr/User';
export { UserCircle } from '@phosphor-icons/react/dist/csr/UserCircle';
export { UserPlus } from '@phosphor-icons/react/dist/csr/UserPlus';
export { Users } from '@phosphor-icons/react/dist/csr/Users';
export { UsersThree } from '@phosphor-icons/react/dist/csr/UsersThree';
export { VideoCamera } from '@phosphor-icons/react/dist/csr/VideoCamera';
export { Wallet } from '@phosphor-icons/react/dist/csr/Wallet';
export { Warning } from '@phosphor-icons/react/dist/csr/Warning';
export { X } from '@phosphor-icons/react/dist/csr/X';

export type Tone = 'mint' | 'sky' | 'lavender' | 'butter' | 'peach' | 'blush';
export type { PhosphorIcon };

export function Ico({ icon: I, tone, size = 20, className = '' }: {
  icon: PhosphorIcon; tone?: Tone; size?: number; className?: string;
}) {
  return (
    <I size={size} weight="duotone" aria-hidden="true" focusable="false"
      className={['ico', tone && `tone-${tone}`, className].filter(Boolean).join(' ')} />
  );
}
