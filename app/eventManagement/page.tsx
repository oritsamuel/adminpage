"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, type FormEvent, useCallback, useEffect, useRef, useState } from "react";

type TicketTransaction = {
  id: string;
  customerName: string;
  customerContact: string;
  voucherCode: string;
  bookingDateTime: string;
  eventName: string;
  eventOrganizer: string;
  organizerId: string;
  originConsigneeUnitId: string;
  originConsigneeUnitName: string;
  eventDateTime: string;
  paymentPhone: string;
  paymentMethod: string;
  paymentReference: string;
  quantity: number;
  totalPrice: number;
  invitedToName: string;
  invitedContact: string;
  status: 'Booked' | 'Redeemed';
  ticketType: 'Regular' | 'VIP' | 'VVIP';
};

type Summary = {
  totalRevenue: number;
  totalBookings: number;
  totalRedeemed: number;
  redeemedPercent: number;
  notRedeemed: number;
  notRedeemedPercent: number;
};

type CompanyOption = { id: string; name: string };
type BranchOption = { id: string; name: string };
type OrganizerCompany = {
  id: string;
  name: string;
  branchName: string;
  admins?: number;
  status: boolean | null;
};
type OrganizerGroup = {
  key: string;
  organizer: string;
  organizerId: string;
  transactions: TicketTransaction[];
  ticketCount: number;
  branchIds: string[];
  branchNames: string[];
  admins?: number;
  status: boolean | null;
};

type CompanyAdmin = {
  name: string;
  phone: string;
};

function extractOptionList(payload: unknown, kind: 'company' | 'branch'): { id: string; name: string }[] {
  const root = payload && typeof payload === 'object' ? payload as Record<string, unknown> : null;
  const candidateCollections = [
    payload,
    root?.data,
    root?.result,
    root?.items,
    root?.value,
  ];
  const list = candidateCollections.find(Array.isArray);
  if (!Array.isArray(list)) return [];

  return list.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const item = entry as Record<string, unknown>;
    const id = kind === 'company'
      ? item.id ?? item.merchantId ?? item.companyId ?? item.company_id
      : item.id ?? item.branchId ?? item.branch_id;
    const name = kind === 'company'
      ? item.name ?? item.merchantName ?? item.companyName ?? item.title
      : item.name ?? item.branchName ?? item.branch;
    if (id === undefined || id === null || id === '' || typeof name !== 'string') return [];
    return [{ id: String(id), name: name.trim() }];
  });
}

function encodeBase64Url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function getApiError(payload: unknown, fallback: string, status?: number) {
  if (!payload || typeof payload !== 'object') {
    if (status === 401) return 'The server-configured Hulubeje bearer token is invalid or expired.';
    return fallback;
  }
  const record = payload as Record<string, unknown>;
  if (typeof record.message === 'string' && record.message.trim()) return record.message;
  if (Array.isArray(record.errorMessages)) {
    const messages = record.errorMessages.filter((message): message is string => typeof message === 'string');
    if (messages.length) return messages.join(' ');
  }
  if (status === 401) return 'The server-configured Hulubeje bearer token is invalid or expired.';
  return fallback;
}

function buildSummaryFromTransactions(transactions: TicketTransaction[]): Summary {
  const totalRevenue = transactions.reduce((sum, transaction) => sum + (Number(transaction.totalPrice) || 0), 0);
  const totalBookings = transactions.reduce((sum, transaction) => sum + (Number(transaction.quantity) || 0), 0);
  const totalRedeemed = transactions
    .filter((transaction) => transaction.status === 'Redeemed')
    .reduce((sum, transaction) => sum + (Number(transaction.quantity) || 0), 0);
  const notRedeemed = totalBookings - totalRedeemed;

  return {
    totalRevenue,
    totalBookings,
    totalRedeemed,
    redeemedPercent: totalBookings > 0 ? Number(((totalRedeemed / totalBookings) * 100).toFixed(1)) : 0,
    notRedeemed,
    notRedeemedPercent: totalBookings > 0 ? Number((((totalBookings - totalRedeemed) / totalBookings) * 100).toFixed(1)) : 0,
  };
}

function PercentBar({ percent, color }: { percent: number; color: string }) {
  const clamped = Math.min(100, Math.max(0, percent || 0));
  return (
    <div style={{ marginTop: '0.5rem' }}>
      <div style={{ height: '4px', background: '#E2E8F0', borderRadius: '99px', overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width: `${clamped}%`,
          background: color,
          borderRadius: '99px',
          transition: 'width 0.6s ease',
        }} />
      </div>
    </div>
  );
}

export default function EventManagement() {
  const pathname = usePathname();
  const isCompaniesView = pathname === "/eventManagement/companies";
  const router = useRouter();
  const [transactions, setTransactions] = useState<TicketTransaction[]>([]);
  const [organizerCompanies, setOrganizerCompanies] = useState<OrganizerCompany[]>([]);
  const [isLoadingOrganizerCompanies, setIsLoadingOrganizerCompanies] = useState(true);
  const [companyListError, setCompanyListError] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterType, setFilterType] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterEvent, setFilterEvent] = useState<string>('All');
  const [filterOrganizer, setFilterOrganizer] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterPayment, setFilterPayment] = useState<string>('All');
  const [filterDateFrom, setFilterDateFrom] = useState<string>('');
  const [filterDateTo, setFilterDateTo] = useState<string>('');
  const [selectedTicket, setSelectedTicket] = useState<TicketTransaction | null>(null);
  const [isScanOpen, setIsScanOpen] = useState(false);
  const [scanValue, setScanValue] = useState('');
  const [scanError, setScanError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [ticketPage, setTicketPage] = useState(1);
  const [selectedOrganizer, setSelectedOrganizer] = useState<string | null>(null);
  const [selectedOrganizerDetails, setSelectedOrganizerDetails] = useState<OrganizerGroup | null>(null);
  const [companyAdmins, setCompanyAdmins] = useState<CompanyAdmin[]>([]);
  const [isLoadingCompanyAdmins, setIsLoadingCompanyAdmins] = useState(false);
  const [companyAdminsError, setCompanyAdminsError] = useState('');
  const [selectedAdminOrganizer, setSelectedAdminOrganizer] = useState<{ id: string; name: string; branchId: string; branchName: string } | null>(null);
  const [adminFullName, setAdminFullName] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminRemark, setAdminRemark] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [isAddCompanyOpen, setIsAddCompanyOpen] = useState(false);
  const [isGenerateEventLinkOpen, setIsGenerateEventLinkOpen] = useState(false);
  const [eventLinkCompanyOptions, setEventLinkCompanyOptions] = useState<CompanyOption[]>([]);
  const [eventLinkBranchOptions, setEventLinkBranchOptions] = useState<BranchOption[]>([]);
  const [eventLinkCompanyId, setEventLinkCompanyId] = useState('');
  const [eventLinkBranchId, setEventLinkBranchId] = useState('');
  const [isLoadingEventLinkCompanies, setIsLoadingEventLinkCompanies] = useState(false);
  const [isLoadingEventLinkBranches, setIsLoadingEventLinkBranches] = useState(false);
  const [eventLinkError, setEventLinkError] = useState('');
  const [generatedEventLink, setGeneratedEventLink] = useState('');
  const [isEventLinkCopied, setIsEventLinkCopied] = useState(false);
  const [companyOptions, setCompanyOptions] = useState<CompanyOption[]>([]);
  const [branchOptions, setBranchOptions] = useState<BranchOption[]>([]);
  const [companyId, setCompanyId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [isCompanySearchOpen, setIsCompanySearchOpen] = useState(false);
  const [highlightedCompanyIndex, setHighlightedCompanyIndex] = useState(0);
  const [branchId, setBranchId] = useState('');
  const [branchName, setBranchName] = useState('');
  const [isLoadingCompanyOptions, setIsLoadingCompanyOptions] = useState(false);
  const [isLoadingBranchOptions, setIsLoadingBranchOptions] = useState(false);
  const [isCreatingCompany, setIsCreatingCompany] = useState(false);
  const [companyError, setCompanyError] = useState('');
  const itemsPerPage = 10;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const filteredCompanyOptions = companyOptions.filter((option) =>
    option.name.toLowerCase().includes(companyName.trim().toLowerCase()),
  );

  useEffect(() => {
    if (!isCompanySearchOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || !target.closest('[data-company-search-root]')) {
        setIsCompanySearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isCompanySearchOpen]);

  const loadBranchOptions = useCallback(async (merchantId: string) => {
    if (!merchantId) {
      setBranchOptions([]);
      setBranchId('');
      setBranchName('');
      return;
    }
    setIsLoadingBranchOptions(true);
    try {
      const response = await fetch(`/api/auth/merchants/${encodeURIComponent(merchantId)}/branches`, { cache: 'no-store' });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(payload, 'Unable to load branch options.', response.status));
      const nextOptions = extractOptionList(payload, 'branch');
      setBranchOptions(nextOptions);
      setBranchId(nextOptions[0]?.id ?? '');
      setBranchName(nextOptions[0]?.name ?? '');
    } catch (loadError) {
      setBranchOptions([]);
      setBranchId('');
      setBranchName('');
      setCompanyError(loadError instanceof Error ? loadError.message : 'Unable to load branch options.');
    } finally {
      setIsLoadingBranchOptions(false);
    }
  }, []);

  const openAddCompany = async () => {
    setCompanyError('');
    setIsAddCompanyOpen(true);
    setIsCompanySearchOpen(false);
    setHighlightedCompanyIndex(0);
    setIsLoadingCompanyOptions(true);
    setCompanyId('');
    setCompanyName('');
    setBranchId('');
    setBranchName('');
    setBranchOptions([]);
    try {
      const response = await fetch('/api/auth/merchants', { cache: 'no-store' });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(payload, 'Unable to load companies.', response.status));
      const nextOptions = extractOptionList(payload, 'company');
      setCompanyOptions(nextOptions);
      const firstCompany = nextOptions[0];
      if (firstCompany) {
        setCompanyId(firstCompany.id);
        setCompanyName(firstCompany.name);
        await loadBranchOptions(firstCompany.id);
      }
    } catch (loadError) {
      setCompanyOptions([]);
      setCompanyError(loadError instanceof Error ? loadError.message : 'Unable to load companies.');
    } finally {
      setIsLoadingCompanyOptions(false);
    }
  };

  const openGenerateEventLink = async () => {
    setEventLinkError('');
    setGeneratedEventLink('');
    setIsEventLinkCopied(false);
    setEventLinkCompanyId('');
    setEventLinkBranchId('');
    setEventLinkBranchOptions([]);
    setIsGenerateEventLinkOpen(true);
    setIsLoadingEventLinkCompanies(true);
    try {
      const response = await fetch('/api/auth/merchants', { cache: 'no-store' });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(payload, 'Unable to load companies.', response.status));
      setEventLinkCompanyOptions(extractOptionList(payload, 'company'));
    } catch (loadError) {
      setEventLinkCompanyOptions([]);
      setEventLinkError(loadError instanceof Error ? loadError.message : 'Unable to load companies.');
    } finally {
      setIsLoadingEventLinkCompanies(false);
    }
  };

  const loadEventLinkBranches = async (merchantId: string) => {
    setEventLinkBranchId('');
    setEventLinkBranchOptions([]);
    setGeneratedEventLink('');
    setIsEventLinkCopied(false);
    if (!merchantId) return;

    setIsLoadingEventLinkBranches(true);
    setEventLinkError('');
    try {
      const response = await fetch(`/api/auth/merchants/${encodeURIComponent(merchantId)}/branches`, { cache: 'no-store' });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(payload, 'Unable to load branch options.', response.status));
      setEventLinkBranchOptions(extractOptionList(payload, 'branch'));
    } catch (loadError) {
      setEventLinkError(loadError instanceof Error ? loadError.message : 'Unable to load branch options.');
    } finally {
      setIsLoadingEventLinkBranches(false);
    }
  };

  const generateEventLink = async () => {
    if (!eventLinkCompanyId || !eventLinkBranchId) {
      setEventLinkError('Please choose both the company and branch.');
      return;
    }

    const linkUrl = new URL('https://event-admin-pi.vercel.app');
    linkUrl.searchParams.set('data', encodeBase64Url(JSON.stringify({
      companyId: eventLinkCompanyId,
      branchId: eventLinkBranchId,
    })));
    const link = linkUrl.toString();
    setGeneratedEventLink(link);
    setIsEventLinkCopied(false);
    setEventLinkError('');
    try {
      await navigator.clipboard.writeText(link);
      setIsEventLinkCopied(true);
    } catch {
      setEventLinkError('The link was created, but could not be copied. Copy it from the field below.');
    }
  };

  const closeGenerateEventLink = () => {
    setIsGenerateEventLinkOpen(false);
    setEventLinkCompanyId('');
    setEventLinkBranchId('');
    setEventLinkBranchOptions([]);
    setGeneratedEventLink('');
    setIsEventLinkCopied(false);
    setEventLinkError('');
  };

  const handleCompanySearchSelect = async (company: CompanyOption) => {
    setCompanyId(company.id);
    setCompanyName(company.name);
    setBranchId('');
    setBranchName('');
    setIsCompanySearchOpen(false);
    setHighlightedCompanyIndex(0);
    await loadBranchOptions(company.id);
  };

  const createCompany = async () => {
    if (!companyName.trim() || !branchName.trim() || !/^\d+$/.test(companyId) || !/^\d+$/.test(branchId)) {
      setCompanyError('Please choose both the company and branch.');
      return;
    }
    setIsCreatingCompany(true);
    setCompanyError('');
    try {
      const response = await fetch('/eventManagement/api/company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyCode: Number(companyId),
          branchCode: Number(branchId),
          companyName: companyName.trim(),
          branchName: branchName.trim(),
        }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(payload, 'Unable to add company.', response.status));
      setIsAddCompanyOpen(false);
    } catch (createError) {
      setCompanyError(createError instanceof Error ? createError.message : 'Unable to add company.');
    } finally {
      setIsCreatingCompany(false);
    }
  };

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      router.push('/login');
      return;
    }

    async function fetchOrganizerCompanies() {
      try {
        const response = await fetch(`/eventManagement/api/company?t=${Date.now()}`, { cache: 'no-store' });
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(getApiError(payload, 'Unable to load event companies.', response.status));

        const record = payload && typeof payload === 'object' && !Array.isArray(payload)
          ? payload as Record<string, unknown>
          : null;
        const candidates = Array.isArray(payload)
          ? payload
          : Array.isArray(record?.data)
            ? record.data
            : Array.isArray(record?.items)
              ? record.items
              : [];
        const nextCompanies = candidates.flatMap((candidate): OrganizerCompany[] => {
          if (!candidate || typeof candidate !== 'object') return [];
          const item = candidate as Record<string, unknown>;
          const id = item.id ?? item.companyId ?? item.companyCode ?? item.company_id;
          const name = item.companyName ?? item.name;
          if (id === undefined || id === null || typeof name !== 'string' || !name.trim()) return [];

          const status = typeof item.status === 'boolean'
            ? item.status
            : typeof item.status === 'string'
              ? item.status.toLowerCase() === 'active'
                ? true
                : item.status.toLowerCase() === 'inactive'
                  ? false
                  : null
              : null;
          const admins = Number(item.admins);

          return [{
            id: String(id),
            name: name.trim(),
            branchName: typeof item.branchName === 'string' ? item.branchName.trim() : '',
            admins: Number.isFinite(admins) ? admins : undefined,
            status,
          }];
        });

        setOrganizerCompanies(nextCompanies);
        setCompanyListError('');
      } catch (loadError) {
        console.error('Failed to fetch event companies:', loadError);
        setOrganizerCompanies([]);
        setCompanyListError(loadError instanceof Error ? loadError.message : 'Unable to load event companies.');
      } finally {
        setIsLoadingOrganizerCompanies(false);
      }
    }

    async function fetchTransactions() {
      try {
        const res = await fetch('/eventManagement/api/transactions?t=' + Date.now());
        const payload = await res.json();

        if (!res.ok || !payload || typeof payload !== 'object' || payload.success !== true) {
          throw new Error(payload?.error || 'Unable to retrieve transactions. Please try again.');
        }

        const nextTransactions = Array.isArray(payload.data) ? payload.data : [];
        const nextSummary = payload.summary && typeof payload.summary.totalRevenue === 'number'
          ? payload.summary
          : buildSummaryFromTransactions(nextTransactions);

        setTransactions(nextTransactions);
        setSummary(nextSummary);
        setError('');
      } catch (err) {
        console.error('Failed to fetch transactions:', err);
        setTransactions([]);
        setSummary(null);
        setError(err instanceof Error ? err.message : 'Unable to retrieve transactions. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    fetchOrganizerCompanies();
    fetchTransactions();
  }, [router]);

  const formatDateTime = (dateString: string) =>
    new Date(dateString).toLocaleString('en-US', {
      month: 'numeric', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
    });

  const formatDateTimeSplit = (dateString: string) => {
    const d = new Date(dateString);
    const datePart = d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' });
    const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    return (
      <span className="datetime-cell">
        <span className="date-part">{datePart}</span>
        <span className="time-part">{timePart}</span>
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    const cls = status === 'Redeemed' ? 'badge-redeemed' : 'badge-booked';
    return <span className={`badge ${cls}`}>{status}</span>;
  };

  // Derived unique options for dropdowns
  const uniqueEvents = Array.from(new Set(transactions.map(t => t.eventName))).sort();
  const uniqueOrganizers = Array.from(new Set([
    ...transactions.map(t => t.eventOrganizer),
    ...organizerCompanies.map(company => company.name),
  ])).sort();
  const uniquePayments = Array.from(new Set(transactions.map(t => t.paymentMethod))).sort();

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const resolveTicketFromCode = useCallback((value: string) => {
    const normalized = value.trim();
    if (!normalized) {
      setScanError('Enter or scan a ticket ID or voucher code.');
      return;
    }

    const match = transactions.find((ticket) => {
      const idMatch = ticket.id.toLowerCase() === normalized.toLowerCase();
      const voucherMatch = ticket.voucherCode.toLowerCase() === normalized.toLowerCase();
      return idMatch || voucherMatch;
    });

    if (!match) {
      setScanError('No ticket was found for that QR code.');
      return;
    }

    setSelectedTicket(match);
    setIsScanOpen(false);
    setScanValue('');
    setScanError('');
    stopCamera();
  }, [stopCamera, transactions]);

  const startCameraScan = useCallback(async () => {
    const BarcodeDetectorCtor = (window as Window & {
      BarcodeDetector?: new (options?: { formats?: string[] }) => {
        detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
      };
    }).BarcodeDetector;

    if (!BarcodeDetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setScanError('Camera scanning is not supported in this browser. Please type the ticket ID instead.');
      setCameraReady(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const tick = async () => {
        if (!videoRef.current || !streamRef.current) return;

        try {
          const barcodes = await detector.detect(videoRef.current);
          if (barcodes.length > 0 && barcodes[0]?.rawValue) {
            resolveTicketFromCode(barcodes[0].rawValue);
            return;
          }
        } catch {
          // Ignore detection errors and continue scanning.
        }

        window.setTimeout(tick, 800);
      };

      window.setTimeout(tick, 800);
    } catch {
      setScanError('Unable to access the camera. Please type the ticket ID instead.');
      setCameraReady(false);
    }
  }, [resolveTicketFromCode]);

  const handleRedeem = async (id: string) => {
    try {
      const ticket = transactions.find(t => t.id === id);
      if (!ticket) return;

      const res = await fetch('/eventManagement/api/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voucherId: ticket.id,
          userId: 3,
        }),
      });

      const result = await res.json();
      if (result.success) {
        setTransactions(prev =>
          prev.map(t => t.id === id ? { ...t, status: 'Redeemed' } : t)
        );
        setSelectedTicket(prev => prev?.id === id ? { ...prev, status: 'Redeemed' } : prev);
      } else {
        console.error('Redemption failed:', result.error);
        alert('Failed to redeem ticket: ' + (result.error || 'Unknown error'));
      }
    } catch (err) {
      console.error('Redemption error:', err);
      alert('Failed to redeem ticket');
    }
  };

  const openOrganizerDetails = async (group: OrganizerGroup) => {
    setSelectedOrganizerDetails(group);
    setCompanyAdmins([]);
    setCompanyAdminsError('');
    if (!group.organizerId) {
      setCompanyAdminsError('Company ID is not available.');
      return;
    }

    setIsLoadingCompanyAdmins(true);
    try {
      const response = await fetch(`/eventManagement/api/companies/${encodeURIComponent(group.organizerId)}/admins`, { cache: 'no-store' });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(getApiError(payload, 'Unable to load admins.', response.status));

      const root = payload && typeof payload === 'object' ? payload as Record<string, unknown> : null;
      const candidates = Array.isArray(payload)
        ? payload
        : Array.isArray(root?.data)
          ? root.data
          : Array.isArray(root?.items)
            ? root.items
            : Array.isArray(root?.value)
              ? root.value
              : Array.isArray(root?.admins)
                ? root.admins
                : [];

      const admins = candidates.flatMap((candidate): CompanyAdmin[] => {
        if (!candidate || typeof candidate !== 'object') return [];
        const item = candidate as Record<string, unknown>;
        const name = [item.fullName, item.full_name, item.name, item.adminName, item.displayName, item.username]
          .find((value): value is string => typeof value === 'string' && value.trim().length > 0)?.trim() ?? '';
        const phone = [item.phone, item.phoneNumber, item.mobile, item.mobileNumber, item.number, item.cellPhone]
          .find((value): value is string => typeof value === 'string' && value.trim().length > 0)?.trim() ?? '';
        return name || phone ? [{ name: name || '—', phone: phone || '—' }] : [];
      });
      setCompanyAdmins(admins);
    } catch (loadError) {
      setCompanyAdminsError(loadError instanceof Error ? loadError.message : 'Unable to load admins.');
    } finally {
      setIsLoadingCompanyAdmins(false);
    }
  };

  const handleAddAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedAdminOrganizer) return;

    const fullName = adminFullName.trim();
    const phone = adminPhone.trim();
    if (!selectedAdminOrganizer.branchId) {
      setAdminError('A branch ID is not available for this company.');
      setAdminSuccess('');
      return;
    }
    if (!fullName || !phone) {
      setAdminError("Please enter the admin's full name and phone number.");
      setAdminSuccess('');
      return;
    }

    setIsAddingAdmin(true);
    setAdminError('');
    setAdminSuccess('');
    try {
      const response = await fetch(`/eventManagement/api/companies/${encodeURIComponent(selectedAdminOrganizer.id)}/admins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          remark: adminRemark.trim(),
          branchId: selectedAdminOrganizer.branchId,
        }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const record = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
        const errors = Array.isArray(record.errorMessages)
          ? record.errorMessages.filter((message): message is string => typeof message === 'string')
          : [];
        const message = typeof record.message === 'string' ? record.message : errors.join(' ');
        throw new Error(message || 'Unable to add admin.');
      }

      setAdminSuccess('Admin added successfully.');
      setAdminFullName('');
      setAdminPhone('');
      setAdminRemark('');
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Unable to add admin.');
    } finally {
      setIsAddingAdmin(false);
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (!isScanOpen) {
      return;
    }

    const timerId = window.setTimeout(() => {
      void startCameraScan();
    }, 0);

    return () => {
      window.clearTimeout(timerId);
      stopCamera();
    };
  }, [isScanOpen, startCameraScan, stopCamera]);

  const filtered = transactions.filter(t => {
    const q = searchQuery.toLowerCase();
    const matchSearch = !q ||
      t.customerName.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q) ||
      t.voucherCode.toLowerCase().includes(q) ||
      t.paymentPhone.toLowerCase().includes(q) ||
      t.customerContact.toLowerCase().includes(q) ||
      t.eventName.toLowerCase().includes(q) ||
      t.eventOrganizer.toLowerCase().includes(q);
    const matchType      = filterType      === 'All' || t.ticketType      === filterType;
    const matchEvent     = filterEvent     === 'All' || t.eventName       === filterEvent;
    const matchOrganizer = filterOrganizer === 'All' || t.eventOrganizer  === filterOrganizer;
    const matchStatus    = filterStatus    === 'All' || t.status          === filterStatus;
    const matchPayment   = filterPayment   === 'All' || t.paymentMethod   === filterPayment;
    const txDate = new Date(t.bookingDateTime);
    const matchFrom = !filterDateFrom || txDate >= new Date(filterDateFrom);
    const matchTo   = !filterDateTo   || txDate <= new Date(filterDateTo + 'T23:59:59');
    return matchSearch && matchType && matchEvent && matchOrganizer && matchStatus && matchPayment && matchFrom && matchTo;
  });

  const groupedTransactions = new Map<string, OrganizerGroup>();
  transactions.forEach((transaction) => {
    const organizer = transaction.eventOrganizer.trim() || 'Unknown organizer';
    const organizerId = transaction.organizerId.trim();
    const key = organizerId || organizer;
    const group = groupedTransactions.get(key) ?? {
      key,
      organizer,
      organizerId,
      transactions: [],
      ticketCount: 0,
      branchIds: [],
      branchNames: [],
      status: null,
    };
    group.transactions.push(transaction);
    group.ticketCount += Number(transaction.quantity) || 0;
    groupedTransactions.set(key, group);
  });

  transactions.forEach((transaction) => {
    const organizer = transaction.eventOrganizer.trim() || 'Unknown organizer';
    const key = transaction.organizerId.trim() || organizer;
    const group = groupedTransactions.get(key);
    if (!group) return;

    const branchId = transaction.originConsigneeUnitId.trim();
    const branchName = transaction.originConsigneeUnitName.trim();
    if (branchId && !group.branchIds.includes(branchId)) group.branchIds.push(branchId);
    if (branchName && !group.branchNames.includes(branchName)) group.branchNames.push(branchName);
  });

  const companyNameCounts = new Map<string, number>();
  organizerCompanies.forEach((company) => {
    const name = company.name.toLowerCase();
    companyNameCounts.set(name, (companyNameCounts.get(name) ?? 0) + 1);
  });

  organizerCompanies.forEach((company) => {
    let group = groupedTransactions.get(company.id);
    if (!group && companyNameCounts.get(company.name.toLowerCase()) === 1) {
      group = Array.from(groupedTransactions.values()).find((candidate) => candidate.organizer.toLowerCase() === company.name.toLowerCase());
    }
    if (!group) {
      group = {
        key: company.id,
        organizer: company.name,
        organizerId: company.id,
        transactions: [],
        ticketCount: 0,
        branchIds: [],
        branchNames: [],
        status: null,
      };
      groupedTransactions.set(company.id, group);
    }

    group.organizer = company.name;
    group.organizerId = company.id;
    group.admins = company.admins;
    group.status = company.status;
    if (company.branchName && !group.branchNames.includes(company.branchName)) {
      group.branchNames.push(company.branchName);
    }
  });

  const companyQuery = searchQuery.trim().toLowerCase();
  const organizerGroups = Array.from(groupedTransactions.values())
    .filter((group) => {
      const matchesSearch = !companyQuery
        || group.organizer.toLowerCase().includes(companyQuery)
        || group.branchNames.some((name) => name.toLowerCase().includes(companyQuery));
      const matchesOrganizer = filterOrganizer === 'All' || group.organizer === filterOrganizer;
      return matchesSearch && matchesOrganizer;
    })
    .sort((a, b) => a.organizer.localeCompare(b.organizer));

  const totalPages = Math.max(1, Math.ceil(organizerGroups.length / itemsPerPage));
  const visiblePage = Math.min(currentPage, totalPages);
  const startIndex = (visiblePage - 1) * itemsPerPage;
  const paginatedOrganizers = organizerGroups.slice(startIndex, startIndex + itemsPerPage);
  const ticketTotalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const visibleTicketPage = Math.min(ticketPage, ticketTotalPages);
  const ticketStartIndex = (visibleTicketPage - 1) * itemsPerPage;
  const paginatedTickets = filtered.slice(ticketStartIndex, ticketStartIndex + itemsPerPage);
  const displaySummary = summary ?? buildSummaryFromTransactions(transactions);

  const hasActiveFilters = !!(searchQuery || filterType !== 'All' || filterEvent !== 'All' || filterOrganizer !== 'All' || filterStatus !== 'All' || filterPayment !== 'All' || filterDateFrom || filterDateTo);

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilterType('All');
    setFilterEvent('All');
    setFilterOrganizer('All');
    setFilterStatus('All');
    setFilterPayment('All');
    setFilterDateFrom('');
    setFilterDateTo('');
  };

  return (
    <>
      {isScanOpen && (
        <div className="modal-overlay" onClick={() => setIsScanOpen(false)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <h2 className="modal-title">Scan Ticket QR</h2>
              <button className="modal-close" onClick={() => setIsScanOpen(false)} aria-label="Close scan modal">×</button>
            </div>

            <div className="modal-body">
              <div className="mb-4 overflow-hidden rounded-xl border border-dashed border-[#dfe3e6] bg-[#f8fafb]">
                <video ref={videoRef} className="h-56 w-full object-cover" muted playsInline autoPlay />
                {!cameraReady && (
                  <div className="flex h-56 items-center justify-center text-center text-xs text-[#67727b]">
                    Camera preview unavailable. Enter the ticket ID manually.
                  </div>
                )}
              </div>

              <label className="filter-label block text-left">Ticket ID or Voucher Code</label>
              <input
                value={scanValue}
                onChange={event => setScanValue(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') {
                    resolveTicketFromCode(scanValue);
                  }
                }}
                placeholder="Paste scanned QR value or ticket ID"
                className="filter-search mt-2 w-full"
              />

              {scanError && <p className="mt-3 text-xs text-[#9b263c]">{scanError}</p>}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setIsScanOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-redeem" onClick={() => resolveTicketFromCode(scanValue)}>
                Open Ticket
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="event-dashboard event-booking-page">
      {/* HEADER */}
      <header className="header animate-fade-in delay-1">
        <div>
          <h1>Event <span>{isCompaniesView ? 'Companies' : 'Tickets'}</span></h1>
          <p>{isCompaniesView ? 'Companies and organizers registered for events.' : 'Real-time overview of ticket sales and revenue.'}</p>
        </div>
        <div className="logo-container">
          <Image src="/logo.png" alt="Event Logo" width={170} height={60} className="logo-image h-auto w-auto" />
        </div>
      </header>

      {loading && (
        <div className="event-data-notice" role="status">Loading ticket sales data...</div>
      )}
      {error && (
        <div className="event-data-notice event-data-error" role="alert">{error}</div>
      )}
      {companyListError && (
        <div className="event-data-notice event-data-error" role="alert">{companyListError}</div>
      )}
      {!isCompaniesView && !loading && !error && transactions.length === 0 && (
        <div className="event-data-notice" role="status">No transactions found for this event. You can still add a company or scan a ticket.</div>
      )}

          {/* SUMMARY CARDS */}
          {!isCompaniesView && <div className="stats-grid animate-fade-in delay-2">
            <div className="stat-card glass-panel">
              <div className="stat-title">Total Revenue</div>
              <div className="stat-value highlight">
                {displaySummary.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB
              </div>
            </div>

            <div className="stat-card glass-panel">
              <div className="stat-title">Total Bookings</div>
              <div className="stat-value">{displaySummary.totalBookings}</div>
            </div>

            <div className="stat-card glass-panel">
              <div className="stat-title">Total Redeemed</div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{displaySummary.totalRedeemed}</div>
              <span className="stat-sub neutral">{displaySummary.redeemedPercent}% of bookings</span>
              <PercentBar percent={displaySummary.redeemedPercent} color="var(--success)" />
            </div>

            <div className="stat-card glass-panel">
              <div className="stat-title">Not Redeemed</div>
              <div className="stat-value" style={{ color: 'var(--warning)' }}>{displaySummary.notRedeemed}</div>
              <span className="stat-sub neutral">{displaySummary.notRedeemedPercent}% of bookings</span>
              <PercentBar percent={displaySummary.notRedeemedPercent} color="var(--warning)" />
            </div>
          </div>}

          {/* TABLE */}
          <div className="glass-panel animate-fade-in delay-3" style={{ overflow: 'visible' }}>
            {/* Table title row */}
            <div className="table-header">
              <div className="table-title">{isCompaniesView ? 'Companies' : 'All Tickets'}</div>
              <div className="flex items-center gap-2">
                {isCompaniesView && <button
                  type="button"
                  className="btn flex items-center gap-2 px-3 py-2"
                  onClick={() => void openAddCompany()}
                  aria-label="Add company"
                >
                  <span aria-hidden="true">+</span>
                  Add Company
                </button>}
                {isCompaniesView && <button
                  type="button"
                  className="btn flex items-center gap-2 px-3 py-2"
                  onClick={() => void openGenerateEventLink()}
                  aria-label="Generate event link"
                >
                  <span aria-hidden="true">↗</span>
                  Generate Link
                </button>}
                {!isCompaniesView && <>
                <button
                  type="button"
                  className="btn btn-redeem flex items-center gap-2 px-3 py-2"
                  onClick={() => {
                    setScanValue('');
                    setScanError('');
                    setIsScanOpen(true);
                  }}
                  aria-label="Scan ticket QR"
                >
                  <span aria-hidden="true">◉</span>
                  Scan QR
                </button>
                <select className="filter-select" value={filterType} onChange={e => setFilterType(e.target.value)}>
                  <option value="All">All Ticket Types</option>
                  <option value="Regular">Regular</option>
                  <option value="VIP">VIP</option>
                  <option value="VVIP">VVIP</option>
                </select>
                </>}
              </div>
            </div>

            {/* Advanced filter bar */}
            <div className="filter-bar">
              {/* Search */}
              <div className="filter-search-wrap">
                <svg className="filter-search-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <input
                  id="filter-search"
                  className="filter-search"
                  type="text"
                  placeholder={isCompaniesView ? 'Search companies or branches...' : 'Search tickets by customer, event, voucher or phone...'}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>

              {!isCompaniesView && <>
              {/* Event Name */}
              <div className="filter-group">
                <label className="filter-label" htmlFor="filter-event">Event Name</label>
                <select id="filter-event" className="filter-select" value={filterEvent} onChange={e => setFilterEvent(e.target.value)}>
                  <option value="All">All Events</option>
                  {uniqueEvents.map(ev => <option key={ev} value={ev}>{ev}</option>)}
                </select>
              </div>

              {/* Organizer */}
              <div className="filter-group">
                <label className="filter-label" htmlFor="filter-organizer">Event Organizer</label>
                <select id="filter-organizer" className="filter-select" value={filterOrganizer} onChange={e => setFilterOrganizer(e.target.value)}>
                  <option value="All">All Organizers</option>
                  {uniqueOrganizers.map(org => <option key={org} value={org}>{org}</option>)}
                </select>
              </div>

              {/* Status */}
              <div className="filter-group">
                <label className="filter-label" htmlFor="filter-status">Status</label>
                <select id="filter-status" className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                  <option value="All">All Status</option>
                  <option value="Booked">Booked</option>
                  <option value="Redeemed">Redeemed</option>
                </select>
              </div>

              {/* Payment Method */}
              <div className="filter-group">
                <label className="filter-label" htmlFor="filter-payment">Payment Method</label>
                <select id="filter-payment" className="filter-select" value={filterPayment} onChange={e => setFilterPayment(e.target.value)}>
                  <option value="All">All</option>
                  {uniquePayments.map(pm => <option key={pm} value={pm}>{pm}</option>)}
                </select>
              </div>

              {/* Date Range */}
              <div className="filter-group">
                <label className="filter-label">Booking Date From</label>
                <input
                  id="filter-date-from"
                  type="date"
                  className="filter-date"
                  value={filterDateFrom}
                  onChange={e => setFilterDateFrom(e.target.value)}
                />
              </div>

              <div className="filter-group">
                <label className="filter-label">To</label>
                <input
                  id="filter-date-to"
                  type="date"
                  className="filter-date"
                  value={filterDateTo}
                  min={filterDateFrom || undefined}
                  onChange={e => setFilterDateTo(e.target.value)}
                />
              </div>
              </>}

              {/* Clear Filters */}
              {hasActiveFilters && (
                <button className="btn-clear-filters" onClick={clearAllFilters}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.95"/>
                  </svg>
                  Clear Filters
                </button>
              )}
            </div>

            {isCompaniesView ? <div className="organizer-table-container">
                <table className="organizer-summary-table">
                  <thead>
                    <tr>
                      <th>Event Organizer</th>
                      <th>Admins</th>
                      <th>Tickets Booked</th>
                      <th>Company Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {organizerGroups.length === 0 ? (
                      <tr>
                        <td colSpan={5}>
                          <div className="organizer-empty-state">
                            {isLoadingOrganizerCompanies || loading
                              ? 'Loading companies and organizer rows...'
                              : 'No companies match the selected filters.'}
                          </div>
                        </td>
                      </tr>
                    ) : paginatedOrganizers.map((group) => {
                      const isExpanded = selectedOrganizer === group.key;
                      const ticketsPanelId = `organizer-tickets-${encodeURIComponent(group.key)}`;

                      return (
                        <Fragment key={group.key}>
                          <tr
                            className={`organizer-clickable-row ${isExpanded ? 'is-expanded' : ''}`}
                            tabIndex={0}
                            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} tickets for ${group.organizer}`}
                            aria-expanded={isExpanded}
                            aria-controls={ticketsPanelId}
                            onClick={() => setSelectedOrganizer(isExpanded ? null : group.key)}
                            onKeyDown={(event) => {
                              if (event.target !== event.currentTarget) return;
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                setSelectedOrganizer(isExpanded ? null : group.key);
                              }
                            }}
                          >
                            <td className="organizer-name-cell">
                              <span className="organizer-name-toggle">
                                <svg
                                  className={`organizer-disclosure-icon ${isExpanded ? 'is-expanded' : ''}`}
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <polyline points="9 18 15 12 9 6" />
                                </svg>
                                <span>
                                  {group.organizer}
                                  {group.branchNames.length > 0 && <small className="organizer-branch-name">{group.branchNames.join(', ')}</small>}
                                </span>
                              </span>
                            </td>
                            <td className="organizer-admin-count">{group.admins ?? '—'}</td>
                            <td className="organizer-count-cell">{group.ticketCount}</td>
                            <td>
                              <span className={`organizer-qr-status ${group.status === true ? 'company-status-active' : group.status === false ? 'company-status-inactive' : ''}`}>
                                {group.status === true ? 'Active' : group.status === false ? 'Inactive' : 'Not provided'}
                              </span>
                            </td>
                            <td>
                              <div className="organizer-row-actions">
                                <button
                                  type="button"
                                  className="btn organizer-details-button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    void openOrganizerDetails(group);
                                  }}
                                >
                                  Details
                                </button>
                                <button
                                  type="button"
                                  className="btn organizer-add-admin-button"
                                  disabled={!group.organizerId || !group.branchIds.length || isAddingAdmin}
                                  title={!group.organizerId
                                    ? 'Organizer company ID is not available'
                                    : !group.branchIds.length
                                      ? 'Branch ID is not available from transaction data'
                                      : `Add an admin for ${group.organizer}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    if (!group.organizerId) return;
                                    setSelectedAdminOrganizer({
                                      id: group.organizerId,
                                      name: group.organizer,
                                      branchId: group.branchIds[0] ?? '',
                                      branchName: group.branchNames.join(', '),
                                    });
                                    setAdminFullName('');
                                    setAdminPhone('');
                                    setAdminRemark('');
                                    setAdminError('');
                                    setAdminSuccess('');
                                  }}
                                >
                                  <span aria-hidden="true">+</span>
                                  Add Admin
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="organizer-expanded-row">
                              <td colSpan={5}>
                                <section className="organizer-tickets-panel" id={ticketsPanelId} aria-label={`Tickets for ${group.organizer}`}>
                                  <div className="organizer-tickets-heading">
                                    <div>
                                      <h3>Tickets for {group.organizer}</h3>
                                      <p>{group.transactions.length} bookings · {group.ticketCount} tickets</p>
                                    </div>
                                    <button type="button" className="organizer-collapse-button" onClick={() => setSelectedOrganizer(null)}>
                                      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <polyline points="18 15 12 9 6 15" />
                                      </svg>
                                      Collapse
                                    </button>
                                  </div>
                                  <div className="organizer-ticket-list" role="table" aria-label="Organizer tickets">
                                    <div className="organizer-ticket-labels" role="row">
                                      <span role="columnheader">Customer</span>
                                      <span role="columnheader">Event &amp; booking</span>
                                      <span role="columnheader">Voucher</span>
                                      <span role="columnheader">Qty &amp; total</span>
                                      <span role="columnheader">Status</span>
                                      <span role="columnheader">Action</span>
                                    </div>
                                    {group.transactions.length > 0 ? group.transactions.map((txn) => (
                                      <div className="organizer-ticket-row" role="row" key={txn.id}>
                                        <div className="organizer-ticket-customer" role="cell">
                                          <strong>{txn.customerName}</strong>
                                          <span>{txn.customerContact || 'No contact'}</span>
                                        </div>
                                        <div className="organizer-ticket-event" role="cell">
                                          <strong>{txn.eventName}</strong>
                                          <span>{formatDateTimeSplit(txn.bookingDateTime)}</span>
                                        </div>
                                        <span className="organizer-ticket-voucher" role="cell">{txn.voucherCode}</span>
                                        <div className="organizer-ticket-total" role="cell">
                                          <strong>{txn.quantity} {txn.quantity === 1 ? 'ticket' : 'tickets'}</strong>
                                          <span>{txn.totalPrice.toFixed(2)} ETB</span>
                                        </div>
                                        <span role="cell">{getStatusBadge(txn.status)}</span>
                                        <span className="organizer-ticket-action" role="cell">
                                          <button type="button" className="btn btn-view" onClick={() => setSelectedTicket(txn)}>View</button>
                                        </span>
                                      </div>
                                    )) : (
                                      <div className="organizer-tickets-empty">No ticket transactions are available for this company.</div>
                                    )}
                                  </div>
                                </section>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
            </div> : <div className="table-container">
              <table className="organizer-tickets-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Event</th>
                    <th>Company</th>
                    <th>Booking Date</th>
                    <th>Voucher</th>
                    <th>Quantity</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="organizer-empty-state">
                          {loading ? 'Loading tickets...' : 'No tickets match the selected filters.'}
                        </div>
                      </td>
                    </tr>
                  ) : paginatedTickets.map((ticket) => (
                    <tr key={ticket.id}>
                      <td>
                        <strong>{ticket.customerName}</strong>
                        <span className="organizer-branch-name">{ticket.customerContact || 'No contact provided'}</span>
                      </td>
                      <td>
                        <strong>{ticket.eventName}</strong>
                        <span className="organizer-branch-name">{ticket.ticketType}</span>
                      </td>
                      <td>{ticket.eventOrganizer || 'Unknown organizer'}</td>
                      <td>{formatDateTimeSplit(ticket.bookingDateTime)}</td>
                      <td className="organizer-ticket-voucher">{ticket.voucherCode || '—'}</td>
                      <td>{ticket.quantity}</td>
                      <td>{ticket.totalPrice.toFixed(2)} ETB</td>
                      <td>{getStatusBadge(ticket.status)}</td>
                      <td>
                        <button type="button" className="btn btn-view" onClick={() => setSelectedTicket(ticket)}>View</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
            {/* Pagination */}
            <div className="table-footer">
              <div className="pagination-info">
                {(isCompaniesView ? organizerGroups.length : filtered.length) === 0 ? null : (
                  <span>
                    {isCompaniesView
                      ? `Showing ${startIndex + 1}–${Math.min(organizerGroups.length, startIndex + paginatedOrganizers.length)} of ${organizerGroups.length} companies`
                      : `Showing ${ticketStartIndex + 1}–${Math.min(filtered.length, ticketStartIndex + paginatedTickets.length)} of ${filtered.length} tickets`}
                  </span>
                )}
              </div>
              <div className="pagination-controls">
                <button className="btn" disabled={isCompaniesView ? visiblePage === 1 : visibleTicketPage === 1} onClick={() => isCompaniesView ? setCurrentPage(Math.max(1, visiblePage - 1)) : setTicketPage(Math.max(1, visibleTicketPage - 1))}>Prev</button>
                <span style={{ margin: '0 0.5rem', color: 'var(--text-secondary)' }}>{isCompaniesView ? visiblePage : visibleTicketPage} / {isCompaniesView ? totalPages : ticketTotalPages}</span>
                <button className="btn" disabled={isCompaniesView ? visiblePage === totalPages : visibleTicketPage === ticketTotalPages} onClick={() => isCompaniesView ? setCurrentPage(Math.min(totalPages, visiblePage + 1)) : setTicketPage(Math.min(ticketTotalPages, visibleTicketPage + 1))}>Next</button>
              </div>
            </div>
          </div>
      
      </div>

      {isAddCompanyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4" onClick={(event) => {
          if (event.target === event.currentTarget && !isCreatingCompany) {
            setIsAddCompanyOpen(false);
            setIsCompanySearchOpen(false);
          }
        }}>
          <div className="w-full max-w-[520px] rounded-[18px] border border-[#ded8d5] bg-[#f3f0ee] p-5 shadow-[0_20px_60px_rgba(10,10,12,0.18)]" role="dialog" aria-modal="true" aria-labelledby="add-company-title">
            <h2 className="mb-7 text-[32px] font-bold tracking-[-0.04em] text-[#201e1d]" id="add-company-title">Add Company</h2>
            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Company Name</label>
                <div data-company-search-root className="relative">
                  <input
                    value={companyName}
                    onFocus={() => {
                      setIsCompanySearchOpen(true);
                      setHighlightedCompanyIndex(0);
                    }}
                    onChange={(event) => {
                      const nextName = event.target.value;
                      const exactMatch = companyOptions.find((option) => option.name.toLowerCase() === nextName.trim().toLowerCase());
                      setCompanyName(nextName);
                      setCompanyId(exactMatch?.id ?? '');
                      setBranchId('');
                      setBranchName('');

                      if (exactMatch) {
                        setIsCompanySearchOpen(false);
                        setHighlightedCompanyIndex(0);
                        void loadBranchOptions(exactMatch.id);
                        return;
                      }

                      setBranchOptions([]);
                      setIsCompanySearchOpen(true);
                      setHighlightedCompanyIndex(0);
                    }}
                    onKeyDown={(event) => {
                      if (!filteredCompanyOptions.length) return;
                      if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        setHighlightedCompanyIndex((current) => (current + 1) % filteredCompanyOptions.length);
                      } else if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        setHighlightedCompanyIndex((current) => (current - 1 + filteredCompanyOptions.length) % filteredCompanyOptions.length);
                      } else if (event.key === 'Enter') {
                        const selectedCompany = filteredCompanyOptions[highlightedCompanyIndex];
                        if (selectedCompany) {
                          event.preventDefault();
                          void handleCompanySearchSelect(selectedCompany);
                        }
                      }
                    }}
                    placeholder={isLoadingCompanyOptions ? 'Loading companies...' : 'Type a company name'}
                    disabled={isLoadingCompanyOptions || !companyOptions.length}
                    className="h-[54px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#efeeed] px-4 pr-12 text-[18px] text-[#2f2b29] outline-none transition focus:border-[#b3a7a1] disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  {companyName && !isLoadingCompanyOptions && companyOptions.length > 0 && (
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setCompanyId('');
                        setCompanyName('');
                        setBranchId('');
                        setBranchName('');
                        setBranchOptions([]);
                        setIsCompanySearchOpen(true);
                        setHighlightedCompanyIndex(0);
                      }}
                      className="absolute inset-y-0 right-3 flex items-center text-[20px] text-[#6b625d] transition hover:text-[#2f2b29]"
                      aria-label="Clear company"
                    >
                      ×
                    </button>
                  )}

                  {isCompanySearchOpen && (
                    <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-[14px] border border-[#d8d1ce] bg-[#f8f6f5] shadow-[0_12px_30px_rgba(15,12,13,0.12)]">
                      {filteredCompanyOptions.length > 0 ? (
                        filteredCompanyOptions.map((option, index) => (
                          <button
                            key={option.id}
                            type="button"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => void handleCompanySearchSelect(option)}
                            className={`flex w-full items-center justify-between px-4 py-3 text-left text-[17px] transition ${
                              index === highlightedCompanyIndex
                                ? 'bg-[#efe9e6] text-[#201e1d]'
                                : 'bg-[#f8f6f5] text-[#3b3634] hover:bg-[#f1efed]'
                            }`}
                          >
                            <span>{option.name}</span>
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-[16px] text-[#6b625d]">No companies found.</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Branch</label>
                <select
                  value={branchId || 'choose'}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    setBranchId(nextId === 'choose' ? '' : nextId);
                    setBranchName(branchOptions.find((option) => option.id === nextId)?.name ?? '');
                  }}
                  disabled={isLoadingBranchOptions || !branchOptions.length}
                  className="h-[54px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#efeeed] px-4 text-[18px] text-[#2f2b29] outline-none transition focus:border-[#b3a7a1] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="choose">{isLoadingBranchOptions ? 'Loading branches...' : 'Select a branch'}</option>
                  {branchOptions.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </div>
            </div>
            {companyError && <div className="mt-4 rounded-[10px] bg-[#f9e8e8] px-3 py-2 text-sm text-[#8a2d2d]" role="alert">{companyError}</div>}
            <div className="mt-7 flex items-center gap-4">
              <button type="button" onClick={() => {
                setIsAddCompanyOpen(false);
                setIsCompanySearchOpen(false);
              }} disabled={isCreatingCompany} className="h-[54px] flex-1 rounded-[14px] border border-[#d7d1ce] bg-[#f7f3f1] text-[18px] font-semibold text-[#2d2a28]">Cancel</button>
              <button type="button" onClick={() => void createCompany()} disabled={isCreatingCompany} className="h-[54px] flex-1 rounded-[14px] bg-[#6b1b3d] text-[18px] font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.08)] disabled:cursor-wait disabled:opacity-60">
                {isCreatingCompany ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isGenerateEventLinkOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeGenerateEventLink();
          }}
        >
          <div
            className="w-full max-w-[520px] rounded-[18px] border border-[#ded8d5] bg-[#f3f0ee] p-5 shadow-[0_20px_60px_rgba(10,10,12,0.18)]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="generate-event-link-title"
          >
            <h2 className="mb-7 text-[28px] font-bold text-[#201e1d]" id="generate-event-link-title">Generate Event Link</h2>
            <div className="space-y-5">
              <div>
                <label htmlFor="event-link-company" className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Company</label>
                <select
                  id="event-link-company"
                  value={eventLinkCompanyId}
                  onChange={(event) => {
                    const nextCompanyId = event.target.value;
                    setEventLinkCompanyId(nextCompanyId);
                    void loadEventLinkBranches(nextCompanyId);
                  }}
                  disabled={isLoadingEventLinkCompanies || !eventLinkCompanyOptions.length}
                  className="h-[54px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#efeeed] px-4 text-[18px] text-[#2f2b29] outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">{isLoadingEventLinkCompanies ? 'Loading companies...' : 'Select a company'}</option>
                  {eventLinkCompanyOptions.map((company) => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="event-link-branch" className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Branch</label>
                <select
                  id="event-link-branch"
                  value={eventLinkBranchId}
                  onChange={(event) => {
                    setEventLinkBranchId(event.target.value);
                    setGeneratedEventLink('');
                    setIsEventLinkCopied(false);
                  }}
                  disabled={!eventLinkCompanyId || isLoadingEventLinkBranches || !eventLinkBranchOptions.length}
                  className="h-[54px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#efeeed] px-4 text-[18px] text-[#2f2b29] outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">{isLoadingEventLinkBranches ? 'Loading branches...' : 'Select a branch'}</option>
                  {eventLinkBranchOptions.map((branch) => (
                    <option key={branch.id} value={branch.id}>{branch.name}</option>
                  ))}
                </select>
              </div>
            </div>
            {eventLinkError && <div className="mt-4 rounded-[10px] bg-[#f9e8e8] px-3 py-2 text-sm text-[#8a2d2d]" role="alert">{eventLinkError}</div>}
            {generatedEventLink && (
              <div className="mt-4">
                <label htmlFor="generated-event-link" className="mb-2 block text-[14px] font-medium text-[#2f2b29]">
                  {isEventLinkCopied ? 'Link copied' : 'Generated link'}
                </label>
                <input
                  id="generated-event-link"
                  value={generatedEventLink}
                  readOnly
                  onFocus={(event) => event.currentTarget.select()}
                  className="h-[46px] w-full rounded-[10px] border border-[#d8d1ce] bg-white px-3 text-[14px] text-[#2f2b29] outline-none"
                />
              </div>
            )}
            <div className="mt-7 flex items-center gap-4">
              <button
                type="button"
                onClick={closeGenerateEventLink}
                className="h-[54px] flex-1 rounded-[14px] border border-[#d7d1ce] bg-[#f7f3f1] text-[18px] font-semibold text-[#2d2a28]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void generateEventLink()}
                disabled={!eventLinkCompanyId || !eventLinkBranchId}
                className="h-[54px] flex-1 rounded-[14px] bg-[#6b1b3d] text-[18px] font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.08)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Generate Link
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedAdminOrganizer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/20 p-4" onClick={(event) => {
          if (event.target === event.currentTarget && !isAddingAdmin) setSelectedAdminOrganizer(null);
        }}>
          <div
            className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[18px] border border-[#ded8d5] bg-[#f3f0ee] p-5 shadow-[0_20px_60px_rgba(10,10,12,0.18)]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-event-admin-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="mb-7 text-[32px] font-bold tracking-[-0.04em] text-[#201e1d]" id="add-event-admin-title">Add Admin</h2>
            <form onSubmit={handleAddAdmin}>
              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Company</label>
                  <input
                    value={`${selectedAdminOrganizer.name}${selectedAdminOrganizer.branchName ? ` | ${selectedAdminOrganizer.branchName}` : ''}`}
                    readOnly
                    className="h-[54px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#f5f2f1] px-4 text-[18px] text-[#2f2b29] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Full Name</label>
                  <input
                    autoComplete="name"
                    required
                    value={adminFullName}
                    onChange={(event) => setAdminFullName(event.target.value)}
                    placeholder="Orit Samuel"
                    className="h-[50px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#f5f2f1] px-4 text-[16px] text-[#2f2b29] outline-none placeholder:text-[#9b9693] focus:border-[#b3a7a1]"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Phone</label>
                  <input
                    autoComplete="tel"
                    required
                    value={adminPhone}
                    onChange={(event) => setAdminPhone(event.target.value)}
                    placeholder="+251911822542"
                    className="h-[50px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#f5f2f1] px-4 text-[16px] text-[#2f2b29] outline-none placeholder:text-[#9b9693] focus:border-[#b3a7a1]"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[16px] font-medium text-[#2f2b29]">Remark</label>
                  <input
                    value={adminRemark}
                    onChange={(event) => setAdminRemark(event.target.value)}
                    placeholder="Branch manager"
                    className="h-[50px] w-full rounded-[14px] border border-[#d8d1ce] bg-[#f5f2f1] px-4 text-[16px] text-[#2f2b29] outline-none placeholder:text-[#9b9693] focus:border-[#b3a7a1]"
                  />
                </div>
              </div>
              {adminError && <div className="mt-4 rounded-[10px] bg-[#f9e8e8] px-3 py-2 text-sm text-[#8a2d2d]" role="alert">{adminError}</div>}
              {adminSuccess && <div className="mt-4 rounded-[10px] bg-[#e6f4ea] px-3 py-2 text-sm text-[#1e7b52]" role="status">{adminSuccess}</div>}
              <div className="mt-7 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setSelectedAdminOrganizer(null)}
                  disabled={isAddingAdmin}
                  className="h-[48px] flex-1 rounded-[14px] border border-[#d7d1ce] bg-[#f7f3f1] text-[16px] font-semibold text-[#2d2a28] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingAdmin}
                  className="h-[48px] flex-1 rounded-[14px] bg-[#6b1b3d] text-[16px] font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.08)] disabled:cursor-wait disabled:opacity-60"
                >
                  {isAddingAdmin ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedOrganizerDetails && (
        <div className="modal-overlay" style={{ backdropFilter: 'blur(5px)', background: 'rgba(15, 23, 42, 0.48)' }} onClick={() => setSelectedOrganizerDetails(null)}>
          <div
            className="modal-panel organizer-company-details-modal"
            style={{ width: 'min(94vw, 39rem)', maxWidth: '39rem', overflow: 'hidden', border: '1px solid #e2e8f0', borderRadius: '12px', background: '#ffffff', boxShadow: '0 24px 70px rgba(15, 23, 42, 0.22)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="organizer-company-details-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header" style={{ minHeight: '84px', borderBottom: '1px solid #eef2f7', background: 'linear-gradient(135deg, #ffffff 0%, #faf7f7 100%)', padding: '16px 18px' }}>
              <div>
                <h2 className="modal-title" id="organizer-company-details-title" style={{ margin: 0, color: '#172033', fontSize: '20px', fontWeight: 800 }}>{selectedOrganizerDetails.organizer}</h2>
                <p className="organizer-company-details-subtitle" style={{ margin: '4px 0 0', color: '#8b182c', fontSize: '11px', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' }}>Company details</p>
              </div>
              <button className="modal-close" type="button" onClick={() => setSelectedOrganizerDetails(null)} aria-label="Close company details" style={{ display: 'grid', width: '36px', height: '36px', placeItems: 'center', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#ffffff', color: '#64748b', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="organizer-company-details-body" style={{ display: 'grid', gap: '16px', padding: '18px', background: '#fbfdff' }}>
              <div className="organizer-company-detail-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                <div style={{ display: 'flex', minHeight: '100px', flexDirection: 'column', justifyContent: 'space-between', border: '1px solid #e2e8f0', borderLeft: '3px solid #8b182c', borderRadius: '10px', padding: '16px', background: '#ffffff', boxShadow: '0 6px 18px rgba(15, 23, 42, 0.055)' }}>
                  <span style={{ color: '#64748b', fontSize: '10px', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Tickets Booked</span>
                  <strong style={{ color: '#172033', fontSize: '24px', lineHeight: 1 }}>{selectedOrganizerDetails.ticketCount}</strong>
                </div>
                <div style={{ display: 'flex', minHeight: '100px', flexDirection: 'column', justifyContent: 'space-between', border: '1px solid #e2e8f0', borderLeft: '3px solid #8b182c', borderRadius: '10px', padding: '16px', background: '#ffffff', boxShadow: '0 6px 18px rgba(15, 23, 42, 0.055)' }}>
                  <span style={{ color: '#64748b', fontSize: '10px', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Company Status</span>
                  <strong style={{ color: selectedOrganizerDetails.status === true ? '#15803d' : selectedOrganizerDetails.status === false ? '#b91c1c' : '#64748b', fontSize: '18px', lineHeight: 1 }}>
                    {selectedOrganizerDetails.status === true ? 'Active' : selectedOrganizerDetails.status === false ? 'Inactive' : 'Not provided'}
                  </strong>
                </div>
              </div>

              <section className="organizer-company-detail-section" style={{ border: '1px solid #e7edf4', borderRadius: '10px', padding: '14px', background: '#ffffff', boxShadow: '0 4px 14px rgba(15, 23, 42, 0.035)' }}>
                <h3 style={{ margin: '0 0 12px', color: '#172033', fontSize: '14px', fontWeight: 800 }}>Company Information</h3>
                <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', margin: 0 }}>
                  <div style={{ border: '1px solid #edf1f5', borderRadius: '8px', padding: '12px', background: '#f8fafc' }}><dt style={{ color: '#64748b', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase' }}>Company ID</dt><dd style={{ margin: '4px 0 0', color: '#334155', fontSize: '13px', fontWeight: 700 }}>{selectedOrganizerDetails.organizerId || '—'}</dd></div>
                  <div style={{ border: '1px solid #edf1f5', borderRadius: '8px', padding: '12px', background: '#f8fafc' }}><dt style={{ color: '#64748b', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase' }}>Branch</dt><dd style={{ margin: '4px 0 0', color: '#334155', fontSize: '13px', fontWeight: 700 }}>{selectedOrganizerDetails.branchNames.join(', ') || 'No branch provided'}</dd></div>
                </dl>
              </section>

              <section className="organizer-company-detail-section" style={{ border: '1px solid #e7edf4', borderRadius: '10px', padding: '14px', background: '#ffffff', boxShadow: '0 4px 14px rgba(15, 23, 42, 0.035)' }}>
                <h3 style={{ margin: '0 0 12px', color: '#172033', fontSize: '14px', fontWeight: 800 }}>Admins</h3>
                {isLoadingCompanyAdmins ? (
                  <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>Loading admins...</p>
                ) : companyAdminsError ? (
                  <p style={{ margin: 0, border: '1px solid #fecaca', borderRadius: '8px', padding: '12px', background: '#fef2f2', color: '#b42318', fontSize: '13px' }}>{companyAdminsError}</p>
                ) : (
                  <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#ffffff' }}>
                    <table style={{ width: '100%', minWidth: '0', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                      <thead>
                        <tr>
                          <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', background: '#f1f5f9', color: '#64748b', fontSize: '11px', textAlign: 'left', textTransform: 'uppercase' }}>Name</th>
                          <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', background: '#f1f5f9', color: '#64748b', fontSize: '11px', textAlign: 'left', textTransform: 'uppercase' }}>Phone</th>
                        </tr>
                      </thead>
                      <tbody>
                        {companyAdmins.length > 0 ? companyAdmins.map((admin) => (
                          <tr key={`${admin.name}-${admin.phone}`}>
                            <td style={{ height: '52px', padding: '12px', borderTop: '1px solid #eef2f7', color: '#334155', fontSize: '13px', fontWeight: 600 }}>{admin.name}</td>
                            <td style={{ height: '52px', padding: '12px', borderTop: '1px solid #eef2f7', color: '#334155', fontSize: '13px' }}>{admin.phone}</td>
                          </tr>
                        )) : (
                          <tr><td colSpan={2} style={{ padding: '16px', color: '#64748b', fontSize: '13px', textAlign: 'center' }}>No admins assigned yet.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'flex-end', borderTop: '1px solid #eef2f7', background: '#ffffff', padding: '12px 18px' }}>
              <button type="button" className="btn btn-view" onClick={() => setSelectedOrganizerDetails(null)} style={{ minWidth: '88px', minHeight: '39px', border: '1px solid #dbe3ec', borderRadius: '8px', background: '#ffffff', color: '#475569', fontWeight: 700 }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── BOOKING DETAILS MODAL ─────────────────── */}
      {selectedTicket && (
        <div className="modal-overlay" onClick={() => setSelectedTicket(null)}>
          <div className="modal-panel" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="modal-header">
              <h2 className="modal-title">Booking Details</h2>
              <button className="modal-close" onClick={() => setSelectedTicket(null)} aria-label="Close">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="modal-title-row">
              <span className="modal-compact-status">{selectedTicket.status} {selectedTicket.ticketType}</span>
            </div>

            <div className="modal-body">
              {/* Booking Information */}
              <div className="modal-section">
                <div className="modal-section-title">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  Booking Information
                </div>
                <div className="modal-detail-row"><span className="modal-detail-label">Customer Name</span><span className="modal-detail-value">{selectedTicket.customerName}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Customer Contact</span><span className="modal-detail-value">{selectedTicket.customerContact}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Voucher Code</span><span className="modal-detail-value modal-mono">{selectedTicket.voucherCode}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Booking Date &amp; Time</span><span className="modal-detail-value">{formatDateTime(selectedTicket.bookingDateTime)}</span></div>
              </div>

              {/* Event Information */}
              <div className="modal-section">
                <div className="modal-section-title">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  Event Information
                </div>
                <div className="modal-detail-row"><span className="modal-detail-label">Event Name</span><span className="modal-detail-value">{selectedTicket.eventName}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Event Organizer</span><span className="modal-detail-value">{selectedTicket.eventOrganizer}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Event Date &amp; Time</span><span className="modal-detail-value">{formatDateTime(selectedTicket.eventDateTime)}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Ticket Type</span><span className="modal-detail-value">{selectedTicket.ticketType}</span></div>
              </div>

              {/* Payment Information */}
              <div className="modal-section">
                <div className="modal-section-title">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                  Payment Information
                </div>
                <div className="modal-detail-row"><span className="modal-detail-label">Payment Phone</span><span className="modal-detail-value">{selectedTicket.paymentPhone}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Payment Method</span><span className="modal-detail-value">{selectedTicket.paymentMethod}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Payment Reference</span><span className="modal-detail-value modal-mono">{selectedTicket.paymentReference}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Quantity</span><span className="modal-detail-value">{selectedTicket.quantity}</span></div>
                <div className="modal-detail-row"><span className="modal-detail-label">Total Price</span><span className="modal-detail-value modal-price">{selectedTicket.totalPrice.toFixed(2)} ETB</span></div>
              </div>

              {/* Invitation Information */}
              {(selectedTicket.invitedToName || selectedTicket.invitedContact) && (
                <div className="modal-section">
                  <div className="modal-section-title">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    Invitation Information
                  </div>
                  {selectedTicket.invitedToName && <div className="modal-detail-row"><span className="modal-detail-label">Invited To Name</span><span className="modal-detail-value">{selectedTicket.invitedToName}</span></div>}
                  {selectedTicket.invitedContact && <div className="modal-detail-row"><span className="modal-detail-label">Invited Contact</span><span className="modal-detail-value">{selectedTicket.invitedContact}</span></div>}
                </div>
              )}
            </div>

            {/* Footer action */}
            <div className="modal-footer">
              <button
                data-viewer-write
                className="modal-btn-redeem"
                disabled={selectedTicket.status === 'Redeemed'}
                onClick={() => handleRedeem(selectedTicket.id)}
              >
                {selectedTicket.status === 'Redeemed' ? '✓ Ticket Redeemed' : 'Redeem Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
