import { useCallback, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { unreadCount } from '@/domain/family/people';
import { useApp } from '../hooks/app-context';
import { useLoad } from '../hooks/useLoad';
import { useOnline } from '../hooks/useOnline';
import { BackIcon, HomeIcon, KeyIcon, MailIcon, PeopleIcon, PersonIcon } from './Icons';

export const Logo = ({ small = false }: { readonly small?: boolean }) => (
  <span className={small ? 'logo small' : 'logo'} aria-hidden="true">
    RS
  </span>
);

const TABS = [
  { to: '/', label: 'Hoy', Icon: HomeIcon },
  { to: '/mensajes', label: 'Mensajes', Icon: MailIcon },
  { to: '/codigo', label: 'Código', Icon: KeyIcon },
  { to: '/quien-recoge', label: 'Quién recoge', Icon: PeopleIcon },
  { to: '/cuenta', label: 'Cuenta', Icon: PersonIcon },
] as const;

export type Tab = (typeof TABS)[number]['to'];

/** Messages of the school not opened yet; 0 while they load or when there are none. */
function useUnread() {
  const { messages } = useApp().app.ports;
  const { data } = useLoad(useCallback(() => messages.list(), [messages]));
  return data ? unreadCount(data) : 0;
}

function TabBar({ active }: { readonly active: Tab }) {
  const unread = useUnread();
  return (
    <nav className="tabs" aria-label="Secciones">
      {TABS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          end
          className={() => (to === active ? 'tab active' : 'tab')}
          aria-current={to === active ? 'page' : undefined}
        >
          <span className="tab-icon">
            <Icon size={26} />
            {to === '/mensajes' && unread > 0 && (
              <span className="tab-count">
                {unread}
                <span className="visually-hidden"> sin leer</span>
              </span>
            )}
          </span>
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

interface ScreenProps {
  readonly title: string;
  readonly subtitle?: string;
  /** Where the back arrow goes; without it, the logo is shown. */
  readonly back?: string | (() => void);
  /** Replaces the arrow of `back`. */
  readonly backIcon?: ReactNode;
  readonly aside?: ReactNode;
  /** Without it there is no tab bar. */
  readonly tab?: Tab;
  /** Stays at the bottom. */
  readonly footer?: ReactNode;
  readonly white?: boolean;
  readonly children: ReactNode;
}

/** A screen with its header and, when it belongs to a section, the tab bar. */
export function Screen({
  title,
  subtitle,
  back,
  backIcon,
  aside,
  tab,
  footer,
  white,
  children,
}: ScreenProps) {
  const online = useOnline();
  const arrow = backIcon ?? <BackIcon size={26} />;
  return (
    <div className={white ? 'screen white' : 'screen'}>
      <header className="header">
        {back === undefined && <Logo small />}
        {typeof back === 'string' && (
          <Link className="icon-button" to={back} aria-label="Volver">
            {arrow}
          </Link>
        )}
        {typeof back === 'function' && (
          <button
            className="icon-button"
            onClick={back}
            aria-label={backIcon ? 'Cerrar' : 'Volver'}
          >
            {arrow}
          </button>
        )}
        <div className="header-text">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {aside}
      </header>
      {!online && (
        <p className="offline" role="status">
          Sin internet. Puede faltar lo más reciente.
        </p>
      )}
      <main className="content">{children}</main>
      {footer && <div className="footer">{footer}</div>}
      {tab && <TabBar active={tab} />}
    </div>
  );
}

/** A screen of the first entry: logo, school and step number. */
export function EntryScreen({
  school,
  step,
  footer,
  children,
}: {
  readonly school: string;
  readonly step?: string | null;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="screen white entry">
      <header className="entry-header">
        <Logo small />
        <span>{school}</span>
        {step && <strong>{step}</strong>}
      </header>
      <main className="content">{children}</main>
      {footer && <div className="footer">{footer}</div>}
    </div>
  );
}
