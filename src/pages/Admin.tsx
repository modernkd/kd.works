import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Header from '../components/ui/Header';
import Footer from '../components/ui/Footer';
import { useCookieState } from '../hooks/useCookieState';
import { useLocale } from '../hooks/useLocale';
import { MetaTags } from '../hooks/useMetaTags';
import styles from './Admin.module.css';
import { notesRequest } from '../lib/notes';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';

interface Note {
  id: number;
  name: string;
  email: string;
  title: string;
  message: string;
  status: string;
  created_at: string;
  approved_at?: string;
}

const getColumns = (
  t: (key: string) => string,
  toggleDropdown: (noteId: number, event: React.MouseEvent) => void,
  openDropdown: number | null,
  handleAction: (action: string, noteId: number) => Promise<void>
): ColumnDef<Note>[] => [
  {
    accessorKey: 'title',
    header: ({ column }) => (
      <button onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')} className={styles.sortButton}>
        {t('adminTableTitle')}
        {{
          asc: ' 🔼',
          desc: ' 🔽',
        }[column.getIsSorted() as string] ?? ''}
      </button>
    ),
    cell: ({ getValue }) => <span className={styles.titleCell}>{getValue() as string}</span>,
  },
  {
    accessorKey: 'message',
    header: ({ column }) => (
      <button onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')} className={styles.sortButton}>
        {t('adminTableMessage')}
        {{
          asc: ' 🔼',
          desc: ' 🔽',
        }[column.getIsSorted() as string] ?? ''}
      </button>
    ),
    cell: ({ getValue }) => <span className={styles.messageCell}>{getValue() as string}</span>,
  },
  {
    accessorKey: 'name',
    header: ({ column }) => (
      <button onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')} className={styles.sortButton}>
        {t('adminTableName')}
        {{
          asc: ' 🔼',
          desc: ' 🔽',
        }[column.getIsSorted() as string] ?? ''}
      </button>
    ),
  },
  {
    accessorKey: 'email',
    header: ({ column }) => (
      <button onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')} className={styles.sortButton}>
        {t('adminTableEmail')}
        {{
          asc: ' 🔼',
          desc: ' 🔽',
        }[column.getIsSorted() as string] ?? ''}
      </button>
    ),
  },
  {
    accessorKey: 'status',
    header: ({ column }) => (
      <button onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')} className={styles.sortButton}>
        {t('adminTableStatus')}
        {{
          asc: ' 🔼',
          desc: ' 🔽',
        }[column.getIsSorted() as string] ?? ''}
      </button>
    ),
    cell: ({ getValue }) => {
      const status = getValue() as string;
      return <span className={`${styles.noteStatus} ${styles[`status-${status}`]}`}>{status}</span>;
    },
  },
  {
    accessorKey: 'created_at',
    header: ({ column }) => (
      <button onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')} className={styles.sortButton}>
        {t('adminTableDate')}
        {{
          asc: ' 🔼',
          desc: ' 🔽',
        }[column.getIsSorted() as string] ?? ''}
      </button>
    ),
    cell: ({ getValue }) => new Date(getValue() as string).toLocaleDateString(),
  },
  {
    id: 'actions',
    header: () => t('adminTableActions'),
    cell: ({ row }) => {
      const note = row.original;
      return (
        <div className={styles.actionsCell}>
          <div className={styles.dropdown}>
            <button onClick={(e) => toggleDropdown(note.id, e)} className={styles.dropdownTrigger}>
              {t('adminActionsButton')} ▼
            </button>
            {openDropdown === note.id && (
              <div className={styles.dropdownMenu}>
                {note.status === 'pending' && (
                  <>
                    <button onClick={() => handleAction('approve', note.id)} className={styles.dropdownItem}>
                      {t('adminApproveButton')}
                    </button>
                    <button onClick={() => handleAction('reject', note.id)} className={styles.dropdownItem}>
                      {t('adminRejectButton')}
                    </button>
                  </>
                )}
                {note.status === 'approved' && (
                  <button onClick={() => handleAction('archive', note.id)} className={styles.dropdownItem}>
                    {t('adminArchiveButton')}
                  </button>
                )}
                {note.status === 'rejected' && (
                  <button onClick={() => handleAction('reapprove', note.id)} className={styles.dropdownItem}>
                    {t('adminReapproveButton')}
                  </button>
                )}
                <button
                  onClick={() => handleAction('delete', note.id)}
                  className={`${styles.dropdownItem} ${styles.deleteItem}`}
                >
                  {t('adminDeleteButton')}
                </button>
              </div>
            )}
          </div>
        </div>
      );
    },
  },
];

export default function Admin() {
  const [adminKey, setAdminKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [locale, setLocale] = useLocale();
  const [isDarkMode, setIsDarkMode] = useCookieState<boolean>('darkMode', false);
  const [openDropdown, setOpenDropdown] = useState<number | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  // Close dropdown when clicking outside or scrolling
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };

    const handleScroll = () => {
      setOpenDropdown(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenDropdown(null);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, []);

  async function fetchNotes(key: string) {
    const response = await notesRequest('/admin/notes', { headers: { Authorization: 'Bearer ' + key } });
    setNotes(await response.json());
  }

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = String(new FormData(event.currentTarget).get('key') ?? '').trim();
    setLoading(true);
    try {
      await fetchNotes(key);
      setAdminKey(key);
    } catch {
      alert(t('adminLoginFailed'));
    } finally {
      setLoading(false);
    }
  }

  function signOut() {
    setAdminKey('');
    setNotes([]);
  }

  async function moderate(id: number, status: 'approved' | 'rejected' | 'delete') {
    if (status === 'delete' && !confirm('Are you sure you want to permanently delete this note?')) return;
    try {
      await notesRequest('/admin/notes/' + id, {
        method: status === 'delete' ? 'DELETE' : 'PATCH',
        headers: { Authorization: 'Bearer ' + adminKey, 'Content-Type': 'application/json' },
        body: status === 'delete' ? undefined : JSON.stringify({ status }),
      });
      await fetchNotes(adminKey);
    } catch {
      alert(t('adminUpdateFailed'));
    }
  }

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  const toggleDropdown = (noteId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    const button = event.target as HTMLElement;
    const rect = button.getBoundingClientRect();

    if (openDropdown === noteId) {
      setOpenDropdown(null);
      return;
    }

    setOpenDropdown(noteId);

    // Position the dropdown dynamically after state update
    setTimeout(() => {
      const dropdown = button.nextElementSibling as HTMLElement;
      if (dropdown) {
        const containerRect = dropdownRef.current?.getBoundingClientRect();
        if (containerRect) {
          // Calculate position relative to the container
          const relativeLeft = rect.left - containerRect.left;
          const relativeTop = rect.bottom - containerRect.top + 4;

          dropdown.style.position = 'absolute';
          dropdown.style.left = `${relativeLeft}px`;
          dropdown.style.top = `${relativeTop}px`;
        } else {
          // Fallback to viewport positioning
          dropdown.style.left = `${rect.left}px`;
          dropdown.style.top = `${rect.bottom + 4}px`;
        }
      }
    }, 0);
  };

  const handleAction = async (action: string, noteId: number) => {
    setOpenDropdown(null);

    if (action === 'approve' || action === 'reapprove') await moderate(noteId, 'approved');
    if (action === 'archive' || action === 'reject') await moderate(noteId, 'rejected');
    if (action === 'delete') await moderate(noteId, 'delete');
  };

  const columns = getColumns(t, toggleDropdown, openDropdown, handleAction);
  const table = useReactTable({
    data: notes,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    state: {
      sorting,
    },
  });

  // Update theme attribute on document element
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [isDarkMode]);

  if (!adminKey) {
    return (
      <>
        <MetaTags
          title="Admin - kd davis"
          description="Admin panel for managing fridge notes"
          image="/fridge-screenshot.webp"
          url="/admin"
        />
        <Header
          showDarkModeToggle={true}
          isDarkMode={isDarkMode}
          showBackLink={true}
          onDarkModeToggle={toggleDarkMode}
          locale={locale}
          linkTo="/fridge"
          linkText="fridge"
        />
        <main className={styles.adminContainer}>
          <form className={styles.loginForm} onSubmit={signIn}>
            <h1>{t('adminLoginTitle')}</h1>
            <p>{t('adminLoginDescription')}</p>
            <input
              type="password"
              autoComplete="current-password"
              name="key"
              className={styles.emailInput}
              aria-label={t('adminKey')}
              required
            />
            <button type="submit" disabled={loading} className={styles.loginButton}>
              {loading ? t('adminSendingButton') : t('adminSendButton')}
            </button>
          </form>
        </main>
        <Footer locale={locale} onLocaleChange={setLocale} />
      </>
    );
  }

  return (
    <>
      <MetaTags
        title="Admin - kd davis"
        description="Admin panel for managing fridge notes"
        image="/fridge-screenshot.webp"
        url="/admin"
      />
      <Header
        showDarkModeToggle={true}
        isDarkMode={isDarkMode}
        showBackLink={true}
        onDarkModeToggle={toggleDarkMode}
        locale={locale}
        linkTo="/fridge"
        linkText="Fridge"
        showSignOut={true}
        onSignOut={signOut}
      />
      <main className={styles.adminContainer}>
        <div className={styles.adminPanel}>
          <h1>{t('adminNoteManagementTitle')}</h1>

          <div className={styles.notesTableContainer} ref={dropdownRef}>
            <table className={styles.notesTable}>
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const sortState = header.column.getIsSorted();
                      const ariaSort = sortState === 'asc' ? 'ascending' : sortState === 'desc' ? 'descending' : 'none';
                      return (
                        <th key={header.id} aria-sort={header.column.getCanSort() ? ariaSort : undefined}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <Footer locale={locale} onLocaleChange={setLocale} />
    </>
  );
}
