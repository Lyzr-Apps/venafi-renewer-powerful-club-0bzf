'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman, type Schedule, type ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { HiShieldCheck, HiCheckCircle, HiExclamationTriangle, HiXCircle } from 'react-icons/hi2'
import { RiRefreshLine, RiDashboardLine, RiHistoryLine, RiSettings3Line, RiSearchLine, RiDownload2Line, RiPlayLine, RiPauseLine, RiArrowDownSLine, RiArrowRightSLine, RiCheckboxCircleLine, RiCloseCircleLine, RiTimeLine, RiServerLine, RiShieldCheckLine, RiInformationLine, RiSendPlaneLine, RiLinkM } from 'react-icons/ri'
import { TbLoader2, TbCertificate, TbClockHour4 } from 'react-icons/tb'

// ============================================================================
// Constants
// ============================================================================

const AGENT_ID = '6999621cbbc45d3372ca0b0d'
const SCHEDULE_ID = '69996223399dfadeac37e2b7'

// ============================================================================
// Types
// ============================================================================

interface CertificateSummary {
  total_certificates: number
  valid: number
  expiring_soon: number
  expired: number
  renewed: number
  failed: number
  scan_timestamp: string
  next_scan: string
}

interface Certificate {
  domain: string
  server: string
  issuer: string
  expiry_date: string
  days_remaining: number
  status: string
  last_renewed: string
  error_message: string
}

interface RenewalHistoryEntry {
  timestamp: string
  domain: string
  action: string
  result: string
  details: string
}

// ============================================================================
// Demo Data
// ============================================================================

const DEMO_CERTIFICATES: Certificate[] = [
  { domain: "api.example.com", server: "prod-server-01", issuer: "Let's Encrypt", expiry_date: "2026-03-15", days_remaining: 22, status: "Expiring Soon", last_renewed: "2025-12-15", error_message: "" },
  { domain: "app.example.com", server: "prod-server-02", issuer: "DigiCert", expiry_date: "2026-08-20", days_remaining: 180, status: "Valid", last_renewed: "2025-08-20", error_message: "" },
  { domain: "cdn.example.com", server: "cdn-edge-01", issuer: "Comodo", expiry_date: "2026-09-10", days_remaining: 201, status: "Valid", last_renewed: "2025-09-10", error_message: "" },
  { domain: "mail.example.com", server: "mail-server-01", issuer: "GlobalSign", expiry_date: "2026-02-25", days_remaining: 4, status: "Expiring Soon", last_renewed: "2025-02-25", error_message: "" },
  { domain: "auth.example.com", server: "auth-cluster-01", issuer: "Let's Encrypt", expiry_date: "2026-02-18", days_remaining: -3, status: "Expired", last_renewed: "2025-02-18", error_message: "Certificate expired" },
  { domain: "dashboard.example.com", server: "web-server-03", issuer: "DigiCert", expiry_date: "2026-11-30", days_remaining: 282, status: "Valid", last_renewed: "2025-11-30", error_message: "" },
  { domain: "staging.example.com", server: "staging-01", issuer: "Let's Encrypt", expiry_date: "2026-04-01", days_remaining: 39, status: "Valid", last_renewed: "2025-10-01", error_message: "" },
  { domain: "payments.example.com", server: "pci-server-01", issuer: "DigiCert EV", expiry_date: "2026-03-05", days_remaining: 12, status: "Expiring Soon", last_renewed: "2025-09-05", error_message: "" }
]

const DEMO_SUMMARY: CertificateSummary = {
  total_certificates: 8,
  valid: 4,
  expiring_soon: 3,
  expired: 1,
  renewed: 0,
  failed: 0,
  scan_timestamp: "2026-02-21T02:00:00Z",
  next_scan: "2026-02-22T02:00:00Z"
}

const DEMO_HISTORY: RenewalHistoryEntry[] = [
  { timestamp: "2026-02-21T02:05:12Z", domain: "api.example.com", action: "Scanned", result: "Warning", details: "Certificate expiring in 22 days. Queued for renewal." },
  { timestamp: "2026-02-21T02:04:45Z", domain: "mail.example.com", action: "Renewed", result: "Success", details: "Certificate successfully renewed via Venafi. New expiry: 2027-02-25." },
  { timestamp: "2026-02-21T02:03:30Z", domain: "auth.example.com", action: "Failed", result: "Failure", details: "Renewal failed: Domain validation error. Manual intervention required." },
  { timestamp: "2026-02-20T02:01:00Z", domain: "payments.example.com", action: "Scanned", result: "Warning", details: "Certificate expiring in 13 days. Renewal queued." },
  { timestamp: "2026-02-19T02:06:00Z", domain: "app.example.com", action: "Deployed", result: "Success", details: "Renewed certificate deployed to prod-server-02 successfully." }
]

// ============================================================================
// Markdown Renderer
// ============================================================================

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ============================================================================
// ErrorBoundary
// ============================================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function getStatusColor(status: string): string {
  const s = (status ?? '').toLowerCase()
  if (s === 'valid') return 'bg-green-500/20 text-green-400 border-green-500/30'
  if (s === 'expiring soon') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
  if (s === 'expired') return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (s === 'failed') return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (s === 'renewal in progress') return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
  if (s === 'renewed') return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
  return 'bg-muted text-muted-foreground border-border'
}

function getResultColor(result: string): string {
  const r = (result ?? '').toLowerCase()
  if (r === 'success') return 'bg-green-500/20 text-green-400 border-green-500/30'
  if (r === 'failure' || r === 'failed') return 'bg-red-500/20 text-red-400 border-red-500/30'
  if (r === 'warning') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
  return 'bg-muted text-muted-foreground border-border'
}

function getActionIcon(action: string) {
  const a = (action ?? '').toLowerCase()
  if (a === 'scanned') return <RiSearchLine className="w-4 h-4" />
  if (a === 'renewed') return <RiRefreshLine className="w-4 h-4" />
  if (a === 'deployed') return <RiServerLine className="w-4 h-4" />
  if (a === 'failed') return <RiCloseCircleLine className="w-4 h-4" />
  return <RiInformationLine className="w-4 h-4" />
}

function computeSummary(certs: Certificate[]): CertificateSummary {
  const valid = certs.filter(c => (c.status ?? '').toLowerCase() === 'valid').length
  const expiringSoon = certs.filter(c => (c.status ?? '').toLowerCase() === 'expiring soon').length
  const expired = certs.filter(c => (c.status ?? '').toLowerCase() === 'expired').length
  const failed = certs.filter(c => (c.status ?? '').toLowerCase() === 'failed').length
  const renewed = certs.filter(c => (c.status ?? '').toLowerCase() === 'renewed').length
  return {
    total_certificates: certs.length,
    valid,
    expiring_soon: expiringSoon,
    expired,
    renewed,
    failed,
    scan_timestamp: '',
    next_scan: ''
  }
}

function getGlobalStatus(summary: CertificateSummary): { label: string; color: string } {
  if ((summary?.expired ?? 0) > 0 || (summary?.failed ?? 0) > 0) {
    return { label: `${(summary?.expired ?? 0) + (summary?.failed ?? 0)} Critical`, color: 'bg-red-500/20 text-red-400 border-red-500/30' }
  }
  if ((summary?.expiring_soon ?? 0) > 0) {
    return { label: `${summary.expiring_soon} Expiring`, color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' }
  }
  return { label: 'All Healthy', color: 'bg-green-500/20 text-green-400 border-green-500/30' }
}

function formatTimestamp(ts: string): string {
  if (!ts) return '-'
  try {
    const d = new Date(ts)
    return d.toLocaleString()
  } catch {
    return ts
  }
}

function exportCSV(history: RenewalHistoryEntry[]) {
  if (!Array.isArray(history) || history.length === 0) return
  const headers = ['Timestamp', 'Domain', 'Action', 'Result', 'Details']
  const rows = history.map(h => [
    h.timestamp ?? '', h.domain ?? '', h.action ?? '', h.result ?? '', (h.details ?? '').replace(/,/g, ';')
  ])
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'renewal_history.csv'
  a.click()
  URL.revokeObjectURL(url)
}

// ============================================================================
// Stat Card Component
// ============================================================================

function StatCard({ icon, label, value, colorClass }: { icon: React.ReactNode; label: string; value: number; colorClass: string }) {
  return (
    <Card className="relative overflow-hidden border-border/50 shadow-lg shadow-black/20">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
            <p className={`text-3xl font-bold font-mono mt-1 ${colorClass}`}>{value}</p>
          </div>
          <div className={`p-3 rounded-xl ${colorClass} bg-opacity-10`} style={{ backgroundColor: 'hsl(var(--muted) / 0.5)' }}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================================
// Dashboard Screen
// ============================================================================

function DashboardScreen({
  certificates,
  summary,
  isScanning,
  onScan,
  statusMessage,
  activeAgentId,
  agentMessage
}: {
  certificates: Certificate[]
  summary: CertificateSummary
  isScanning: boolean
  onScan: () => void
  statusMessage: { type: 'success' | 'error' | 'info'; text: string } | null
  activeAgentId: string | null
  agentMessage: string
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortField, setSortField] = useState<keyof Certificate>('days_remaining')
  const [sortAsc, setSortAsc] = useState(true)

  const safeCerts = Array.isArray(certificates) ? certificates : []

  const filteredCerts = safeCerts.filter(cert => {
    const matchesSearch = (cert?.domain ?? '').toLowerCase().includes(searchQuery.toLowerCase()) || (cert?.server ?? '').toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || (cert?.status ?? '').toLowerCase() === statusFilter.toLowerCase()
    return matchesSearch && matchesStatus
  })

  const sortedCerts = [...filteredCerts].sort((a, b) => {
    const aVal = a?.[sortField] ?? ''
    const bVal = b?.[sortField] ?? ''
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortAsc ? aVal - bVal : bVal - aVal
    }
    return sortAsc ? String(aVal).localeCompare(String(bVal)) : String(bVal).localeCompare(String(aVal))
  })

  const handleSort = (field: keyof Certificate) => {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const sortIndicator = (field: keyof Certificate) => {
    if (sortField !== field) return null
    return <span className="ml-1 text-xs">{sortAsc ? '\u2191' : '\u2193'}</span>
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {summary?.scan_timestamp ? `Last scan: ${formatTimestamp(summary.scan_timestamp)}` : 'Monitor and manage your SSL certificates'}
          </p>
        </div>
        <Button onClick={onScan} disabled={isScanning} className="gap-2 shadow-lg shadow-primary/20">
          {isScanning ? <TbLoader2 className="w-4 h-4 animate-spin" /> : <RiRefreshLine className="w-4 h-4" />}
          {isScanning ? 'Scanning...' : 'Scan & Renew Now'}
        </Button>
      </div>

      {/* Status Banner */}
      {statusMessage && (
        <div className={`rounded-xl border p-4 flex items-start gap-3 ${statusMessage.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : statusMessage.type === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-blue-500/10 border-blue-500/30 text-blue-400'}`}>
          {statusMessage.type === 'success' ? <RiCheckboxCircleLine className="w-5 h-5 mt-0.5 flex-shrink-0" /> : statusMessage.type === 'error' ? <RiCloseCircleLine className="w-5 h-5 mt-0.5 flex-shrink-0" /> : <RiInformationLine className="w-5 h-5 mt-0.5 flex-shrink-0" />}
          <div className="text-sm">{renderMarkdown(statusMessage.text)}</div>
        </div>
      )}

      {/* Agent Message */}
      {agentMessage && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <div className="text-sm">{renderMarkdown(agentMessage)}</div>
          </CardContent>
        </Card>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<HiShieldCheck className="w-6 h-6 text-primary" />} label="Total Certificates" value={summary?.total_certificates ?? 0} colorClass="text-foreground" />
        <StatCard icon={<HiCheckCircle className="w-6 h-6 text-green-400" />} label="Valid" value={summary?.valid ?? 0} colorClass="text-green-400" />
        <StatCard icon={<HiExclamationTriangle className="w-6 h-6 text-yellow-400" />} label="Expiring Soon" value={summary?.expiring_soon ?? 0} colorClass="text-yellow-400" />
        <StatCard icon={<HiXCircle className="w-6 h-6 text-red-400" />} label="Expired / Failed" value={(summary?.expired ?? 0) + (summary?.failed ?? 0)} colorClass="text-red-400" />
      </div>

      {/* Filter Bar */}
      <Card className="border-border/50">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="relative flex-1 w-full">
              <RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by domain or server..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 bg-background border-border" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px] bg-background border-border">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="valid">Valid</SelectItem>
                <SelectItem value="expiring soon">Expiring Soon</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Certificate Table */}
      <Card className="border-border/50 shadow-lg shadow-black/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <TbCertificate className="w-5 h-5 text-primary" />
            Certificates ({sortedCerts.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <div className="min-w-[900px]">
              <Table>
                <TableHeader>
                  <TableRow className="border-border/50 hover:bg-transparent">
                    <TableHead className="cursor-pointer select-none text-xs uppercase tracking-wider" onClick={() => handleSort('domain')}>Domain {sortIndicator('domain')}</TableHead>
                    <TableHead className="cursor-pointer select-none text-xs uppercase tracking-wider" onClick={() => handleSort('server')}>Server {sortIndicator('server')}</TableHead>
                    <TableHead className="cursor-pointer select-none text-xs uppercase tracking-wider" onClick={() => handleSort('issuer')}>Issuer {sortIndicator('issuer')}</TableHead>
                    <TableHead className="cursor-pointer select-none text-xs uppercase tracking-wider" onClick={() => handleSort('expiry_date')}>Expiry Date {sortIndicator('expiry_date')}</TableHead>
                    <TableHead className="cursor-pointer select-none text-xs uppercase tracking-wider" onClick={() => handleSort('days_remaining')}>Days Left {sortIndicator('days_remaining')}</TableHead>
                    <TableHead className="cursor-pointer select-none text-xs uppercase tracking-wider" onClick={() => handleSort('status')}>Status {sortIndicator('status')}</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Last Renewed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedCerts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                        <div className="flex flex-col items-center gap-2">
                          <TbCertificate className="w-8 h-8 opacity-50" />
                          <p>No certificates found matching your filters.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortedCerts.map((cert, idx) => {
                      const isExpiredOrFailed = (cert?.status ?? '').toLowerCase() === 'expired' || (cert?.status ?? '').toLowerCase() === 'failed'
                      return (
                        <TableRow key={`${cert?.domain ?? ''}-${idx}`} className={`border-border/30 transition-colors ${isExpiredOrFailed ? 'bg-red-500/5' : ''}`}>
                          <TableCell className="font-mono text-sm font-medium">{cert?.domain ?? '-'}</TableCell>
                          <TableCell className="font-mono text-sm text-muted-foreground">{cert?.server ?? '-'}</TableCell>
                          <TableCell className="text-sm">{cert?.issuer ?? '-'}</TableCell>
                          <TableCell className="font-mono text-sm">{cert?.expiry_date ?? '-'}</TableCell>
                          <TableCell>
                            <span className={`font-mono text-sm font-semibold ${(cert?.days_remaining ?? 0) <= 0 ? 'text-red-400' : (cert?.days_remaining ?? 0) <= 30 ? 'text-yellow-400' : 'text-green-400'}`}>
                              {cert?.days_remaining ?? 0}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(cert?.status ?? '')}`}>
                              {cert?.status ?? 'Unknown'}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{cert?.last_renewed ?? '-'}</TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Active Agent Indicator */}
      {activeAgentId && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <TbLoader2 className="w-3 h-3 animate-spin" />
          <span>Certificate Renewal Agent is processing...</span>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Renewal History Screen
// ============================================================================

function HistoryScreen({ history }: { history: RenewalHistoryEntry[] }) {
  const [dateFilter, setDateFilter] = useState('')
  const [expandedRow, setExpandedRow] = useState<number | null>(null)

  const safeHistory = Array.isArray(history) ? history : []

  const filteredHistory = dateFilter
    ? safeHistory.filter(h => (h?.timestamp ?? '').startsWith(dateFilter))
    : safeHistory

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Renewal History</h2>
          <p className="text-sm text-muted-foreground mt-1">Complete log of certificate scanning, renewal, and deployment actions</p>
        </div>
        <Button variant="outline" onClick={() => exportCSV(safeHistory)} disabled={safeHistory.length === 0} className="gap-2">
          <RiDownload2Line className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Date Filter */}
      <Card className="border-border/50">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <Label className="text-sm text-muted-foreground whitespace-nowrap">Filter by date:</Label>
            <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="max-w-[200px] bg-background border-border" />
            {dateFilter && (
              <Button variant="ghost" size="sm" onClick={() => setDateFilter('')} className="text-xs">Clear</Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* History Table */}
      <Card className="border-border/50 shadow-lg shadow-black/10">
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <div className="min-w-[700px]">
              <Table>
                <TableHeader>
                  <TableRow className="border-border/50 hover:bg-transparent">
                    <TableHead className="text-xs uppercase tracking-wider w-8"></TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Timestamp</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Domain</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Action</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Result</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredHistory.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                        <div className="flex flex-col items-center gap-2">
                          <RiHistoryLine className="w-8 h-8 opacity-50" />
                          <p>No renewal history available yet.</p>
                          <p className="text-xs">Run a scan to generate history entries.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredHistory.map((entry, idx) => (
                      <React.Fragment key={idx}>
                        <TableRow className="border-border/30 cursor-pointer transition-colors hover:bg-muted/30" onClick={() => setExpandedRow(expandedRow === idx ? null : idx)}>
                          <TableCell className="w-8 text-muted-foreground">
                            {expandedRow === idx ? <RiArrowDownSLine className="w-4 h-4" /> : <RiArrowRightSLine className="w-4 h-4" />}
                          </TableCell>
                          <TableCell className="font-mono text-xs">{formatTimestamp(entry?.timestamp ?? '')}</TableCell>
                          <TableCell className="font-mono text-sm font-medium">{entry?.domain ?? '-'}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-sm">
                              {getActionIcon(entry?.action ?? '')}
                              {entry?.action ?? '-'}
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getResultColor(entry?.result ?? '')}`}>
                              {entry?.result ?? 'Unknown'}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-[300px] truncate">{entry?.details ?? '-'}</TableCell>
                        </TableRow>
                        {expandedRow === idx && (
                          <TableRow className="border-border/30 bg-muted/10">
                            <TableCell colSpan={6} className="p-4">
                              <div className="text-sm text-foreground">{renderMarkdown(entry?.details ?? '')}</div>
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================================
// Settings Screen
// ============================================================================

function SettingsScreen({
  scheduleData,
  scheduleLoading,
  scheduleLogs,
  onToggleSchedule,
  onRefreshSchedule,
  scheduleToggling
}: {
  scheduleData: Schedule | null
  scheduleLoading: boolean
  scheduleLogs: ExecutionLog[]
  onToggleSchedule: () => void
  onRefreshSchedule: () => void
  scheduleToggling: boolean
}) {
  const [expiryThreshold, setExpiryThreshold] = useState('30')
  const [slackChannel, setSlackChannel] = useState('#ssl-alerts')
  const [testingSlack, setTestingSlack] = useState(false)
  const [slackStatus, setSlackStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [testingVenafi, setTestingVenafi] = useState(false)
  const [venafiStatus, setVenafiStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const safeLogs = Array.isArray(scheduleLogs) ? scheduleLogs : []

  const handleTestSlack = async () => {
    setTestingSlack(true)
    setSlackStatus(null)
    try {
      const result = await callAIAgent(`Send a test notification to Slack channel ${slackChannel}: "CertGuard test notification - SSL certificate monitoring is active."`, AGENT_ID)
      if (result.success) {
        setSlackStatus({ type: 'success', text: 'Test notification sent successfully to ' + slackChannel })
      } else {
        setSlackStatus({ type: 'error', text: result?.error ?? 'Failed to send test notification' })
      }
    } catch {
      setSlackStatus({ type: 'error', text: 'Failed to send test notification' })
    }
    setTestingSlack(false)
  }

  const handleTestVenafi = async () => {
    setTestingVenafi(true)
    setVenafiStatus(null)
    try {
      const result = await callAIAgent('Test the connection to the Venafi API and report status.', AGENT_ID)
      if (result.success) {
        setVenafiStatus({ type: 'success', text: 'Venafi connection is healthy.' })
      } else {
        setVenafiStatus({ type: 'error', text: result?.error ?? 'Venafi connection failed' })
      }
    } catch {
      setVenafiStatus({ type: 'error', text: 'Unable to reach Venafi API' })
    }
    setTestingVenafi(false)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Configure certificate renewal thresholds, schedules, and integrations</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expiry Threshold */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TbClockHour4 className="w-5 h-5 text-primary" />
              Expiry Threshold
            </CardTitle>
            <CardDescription>Certificates expiring within this many days will be flagged for renewal.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <Input type="number" value={expiryThreshold} onChange={(e) => setExpiryThreshold(e.target.value)} className="max-w-[120px] bg-background border-border font-mono" min="1" max="365" />
              <span className="text-sm text-muted-foreground">days before expiry</span>
            </div>
          </CardContent>
        </Card>

        {/* Scan Schedule */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <RiTimeLine className="w-5 h-5 text-primary" />
              Scan Schedule
            </CardTitle>
            <CardDescription>Automated certificate scanning schedule.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {scheduleLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <TbLoader2 className="w-4 h-4 animate-spin" />
                Loading schedule...
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Cron Expression</span>
                    <code className="font-mono text-sm bg-muted/50 px-2 py-1 rounded">{scheduleData?.cron_expression ?? '0 2 * * *'}</code>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Human Readable</span>
                    <span className="text-sm font-medium">{scheduleData?.cron_expression ? cronToHuman(scheduleData.cron_expression) : cronToHuman('0 2 * * *')}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Timezone</span>
                    <span className="text-sm">{scheduleData?.timezone ?? 'UTC'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${scheduleData?.is_active ? 'text-green-400' : 'text-red-400'}`}>
                      <span className={`w-2 h-2 rounded-full ${scheduleData?.is_active ? 'bg-green-400' : 'bg-red-400'}`}></span>
                      {scheduleData?.is_active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  {scheduleData?.next_run_time && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Next Run</span>
                      <span className="text-sm font-mono">{formatTimestamp(scheduleData.next_run_time)}</span>
                    </div>
                  )}
                </div>
                <Separator className="bg-border/50" />
                <div className="flex gap-2">
                  <Button variant={scheduleData?.is_active ? 'destructive' : 'default'} size="sm" onClick={onToggleSchedule} disabled={scheduleToggling} className="gap-2">
                    {scheduleToggling ? <TbLoader2 className="w-4 h-4 animate-spin" /> : scheduleData?.is_active ? <RiPauseLine className="w-4 h-4" /> : <RiPlayLine className="w-4 h-4" />}
                    {scheduleData?.is_active ? 'Pause Schedule' : 'Resume Schedule'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={onRefreshSchedule} disabled={scheduleLoading} className="gap-2">
                    <RiRefreshLine className="w-4 h-4" />
                    Refresh
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Slack Configuration */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <RiSendPlaneLine className="w-5 h-5 text-primary" />
              Slack Notifications
            </CardTitle>
            <CardDescription>Configure Slack channel for certificate alerts.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm">Channel Name</Label>
              <Input value={slackChannel} onChange={(e) => setSlackChannel(e.target.value)} placeholder="#ssl-alerts" className="bg-background border-border font-mono" />
            </div>
            <Button variant="outline" size="sm" onClick={handleTestSlack} disabled={testingSlack} className="gap-2">
              {testingSlack ? <TbLoader2 className="w-4 h-4 animate-spin" /> : <RiSendPlaneLine className="w-4 h-4" />}
              Test Notification
            </Button>
            {slackStatus && (
              <div className={`rounded-lg border p-3 text-sm ${slackStatus.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
                {slackStatus.text}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Venafi Connection */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <RiLinkM className="w-5 h-5 text-primary" />
              Venafi Connection
            </CardTitle>
            <CardDescription>Venafi Trust Protection Platform connection status.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
              <span className={`w-3 h-3 rounded-full ${venafiStatus?.type === 'success' ? 'bg-green-400' : venafiStatus?.type === 'error' ? 'bg-red-400' : 'bg-yellow-400 animate-pulse'}`}></span>
              <span className="text-sm">
                {venafiStatus?.type === 'success' ? 'Connected' : venafiStatus?.type === 'error' ? 'Connection Failed' : 'Status Unknown'}
              </span>
            </div>
            <Button variant="outline" size="sm" onClick={handleTestVenafi} disabled={testingVenafi} className="gap-2">
              {testingVenafi ? <TbLoader2 className="w-4 h-4 animate-spin" /> : <RiRefreshLine className="w-4 h-4" />}
              Test Connection
            </Button>
            {venafiStatus && (
              <div className={`rounded-lg border p-3 text-sm ${venafiStatus.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
                {venafiStatus.text}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Schedule Execution Logs */}
      <Card className="border-border/50 shadow-lg shadow-black/10">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <RiHistoryLine className="w-5 h-5 text-primary" />
            Schedule Execution History
          </CardTitle>
          <CardDescription>Recent automated scan executions.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="w-full max-h-[300px]">
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="text-xs uppercase tracking-wider">Executed At</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">Attempt</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">Status</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider">Message</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {safeLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground text-sm">
                      No execution logs available yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  safeLogs.slice(0, 10).map((log, idx) => (
                    <TableRow key={log?.id ?? idx} className="border-border/30">
                      <TableCell className="font-mono text-xs">{formatTimestamp(log?.executed_at ?? '')}</TableCell>
                      <TableCell className="text-sm">{log?.attempt ?? 0}/{log?.max_attempts ?? 0}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${log?.success ? 'bg-green-500/20 text-green-400 border-green-500/30' : 'bg-red-500/20 text-red-400 border-red-500/30'}`}>
                          {log?.success ? 'Success' : 'Failed'}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[300px] truncate">{log?.payload_message ?? '-'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Agent Info */}
      <Card className="border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm text-muted-foreground">Agent Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary"></span>
              <span className="font-medium text-foreground">Certificate Renewal Agent</span>
            </div>
            <Separator orientation="vertical" className="h-4 bg-border" />
            <span className="font-mono">{AGENT_ID}</span>
            <Separator orientation="vertical" className="h-4 bg-border" />
            <span>JSON Response</span>
            <Separator orientation="vertical" className="h-4 bg-border" />
            <span>Tools: Slack</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================================
// Main Page Component
// ============================================================================

export default function Page() {
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'history' | 'settings'>('dashboard')
  const [certificates, setCertificates] = useState<Certificate[]>(DEMO_CERTIFICATES)
  const [summary, setSummary] = useState<CertificateSummary>(DEMO_SUMMARY)
  const [renewalHistory, setRenewalHistory] = useState<RenewalHistoryEntry[]>(DEMO_HISTORY)
  const [agentMessage, setAgentMessage] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [useSampleData, setUseSampleData] = useState(true)

  // Schedule state
  const [scheduleData, setScheduleData] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleToggling, setScheduleToggling] = useState(false)

  // Load schedule data
  const loadScheduleData = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const schedulesResult = await listSchedules({ agentId: AGENT_ID })
      if (schedulesResult.success && Array.isArray(schedulesResult.schedules) && schedulesResult.schedules.length > 0) {
        const found = schedulesResult.schedules.find(s => s?.id === SCHEDULE_ID) ?? schedulesResult.schedules[0]
        if (found) {
          setScheduleData(found)
          // Load logs for the schedule
          const logsResult = await getScheduleLogs(found.id, { limit: 10 })
          if (logsResult.success) {
            setScheduleLogs(Array.isArray(logsResult.executions) ? logsResult.executions : [])
          }
        }
      }
    } catch {
      // Silently handle - schedule might not exist yet
    }
    setScheduleLoading(false)
  }, [])

  useEffect(() => {
    loadScheduleData()
  }, [loadScheduleData])

  // Handle scan
  const handleScan = async () => {
    setIsScanning(true)
    setStatusMessage({ type: 'info', text: 'Initiating SSL certificate scan and renewal cycle...' })
    setActiveAgentId(AGENT_ID)
    setAgentMessage('')

    try {
      const result = await callAIAgent(
        'Execute SSL certificate scan and renewal cycle. Scan all tracked certificates, renew any expiring within threshold, deploy renewed certificates, and send Slack notification with results summary.',
        AGENT_ID
      )

      if (result.success) {
        const data = result?.response?.result

        // Update certificates
        if (Array.isArray(data?.certificates) && data.certificates.length > 0) {
          setCertificates(data.certificates)
          const newSummary = data?.summary ?? computeSummary(data.certificates)
          setSummary({
            total_certificates: newSummary?.total_certificates ?? data.certificates.length,
            valid: newSummary?.valid ?? 0,
            expiring_soon: newSummary?.expiring_soon ?? 0,
            expired: newSummary?.expired ?? 0,
            renewed: newSummary?.renewed ?? 0,
            failed: newSummary?.failed ?? 0,
            scan_timestamp: newSummary?.scan_timestamp ?? '',
            next_scan: newSummary?.next_scan ?? ''
          })
        } else if (data?.summary) {
          setSummary({
            total_certificates: data.summary?.total_certificates ?? summary.total_certificates,
            valid: data.summary?.valid ?? summary.valid,
            expiring_soon: data.summary?.expiring_soon ?? summary.expiring_soon,
            expired: data.summary?.expired ?? summary.expired,
            renewed: data.summary?.renewed ?? summary.renewed,
            failed: data.summary?.failed ?? summary.failed,
            scan_timestamp: data.summary?.scan_timestamp ?? '',
            next_scan: data.summary?.next_scan ?? ''
          })
        }

        // Update renewal history
        if (Array.isArray(data?.renewal_history) && data.renewal_history.length > 0) {
          setRenewalHistory(prev => {
            const existing = Array.isArray(prev) ? prev : []
            return [...data.renewal_history, ...existing]
          })
        }

        // Agent message
        if (data?.message) {
          setAgentMessage(String(data.message))
        }

        const renewed = data?.summary?.renewed ?? 0
        const failed = data?.summary?.failed ?? 0
        setStatusMessage({
          type: failed > 0 ? 'error' : 'success',
          text: `Scan complete. ${renewed} certificate(s) renewed, ${failed} failed. ${data?.summary?.expiring_soon ?? 0} expiring soon.`
        })
      } else {
        setStatusMessage({
          type: 'error',
          text: result?.error ?? 'Scan failed. Please try again.'
        })
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'An unexpected error occurred during the scan.'
      })
    }

    setActiveAgentId(null)
    setIsScanning(false)
  }

  // Handle schedule toggle
  const handleToggleSchedule = async () => {
    if (!scheduleData?.id) return
    setScheduleToggling(true)
    try {
      if (scheduleData.is_active) {
        await pauseSchedule(scheduleData.id)
      } else {
        await resumeSchedule(scheduleData.id)
      }
      // Always refresh the full schedule list after toggle
      await loadScheduleData()
    } catch {
      // Error handled silently
    }
    setScheduleToggling(false)
  }

  // Toggle sample data
  const handleToggleSampleData = (checked: boolean) => {
    setUseSampleData(checked)
    if (checked) {
      setCertificates(DEMO_CERTIFICATES)
      setSummary(DEMO_SUMMARY)
      setRenewalHistory(DEMO_HISTORY)
      setAgentMessage('')
      setStatusMessage(null)
    } else {
      setCertificates([])
      setSummary({ total_certificates: 0, valid: 0, expiring_soon: 0, expired: 0, renewed: 0, failed: 0, scan_timestamp: '', next_scan: '' })
      setRenewalHistory([])
      setAgentMessage('')
      setStatusMessage(null)
    }
  }

  const globalStatus = getGlobalStatus(summary)

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: <RiDashboardLine className="w-5 h-5" /> },
    { id: 'history' as const, label: 'Renewal History', icon: <RiHistoryLine className="w-5 h-5" /> },
    { id: 'settings' as const, label: 'Settings', icon: <RiSettings3Line className="w-5 h-5" /> }
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex font-sans" style={{ letterSpacing: '-0.01em', lineHeight: '1.5' }}>
        {/* Sidebar */}
        <aside className="w-64 flex-shrink-0 border-r border-border/50 flex flex-col" style={{ backgroundColor: 'hsl(231 18% 12%)' }}>
          {/* Logo */}
          <div className="p-5 border-b border-border/30">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/15">
                <RiShieldCheckLine className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">CertGuard</h1>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">SSL Monitor</p>
              </div>
            </div>
            <div className="mt-3">
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${globalStatus.color}`}>
                {globalStatus.label}
              </span>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-3 space-y-1">
            {navItems.map(item => (
              <button key={item.id} onClick={() => setActiveScreen(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${activeScreen === item.id ? 'bg-primary/15 text-primary shadow-sm' : 'text-muted-foreground hover:bg-muted/30 hover:text-foreground'}`}>
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>

          {/* Sample Data Toggle */}
          <div className="p-4 border-t border-border/30">
            <div className="flex items-center justify-between mb-4">
              <Label className="text-xs text-muted-foreground">Sample Data</Label>
              <Switch checked={useSampleData} onCheckedChange={handleToggleSampleData} />
            </div>

            {/* Schedule Status */}
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className={`w-2 h-2 rounded-full ${scheduleData?.is_active ? 'bg-green-400' : scheduleData ? 'bg-red-400' : 'bg-yellow-400 animate-pulse'}`}></span>
              <span>Schedule: {scheduleData?.is_active ? 'Active' : scheduleData ? 'Paused' : 'Loading...'}</span>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto p-6 lg:p-8">
            {activeScreen === 'dashboard' && (
              <DashboardScreen
                certificates={certificates}
                summary={summary}
                isScanning={isScanning}
                onScan={handleScan}
                statusMessage={statusMessage}
                activeAgentId={activeAgentId}
                agentMessage={agentMessage}
              />
            )}
            {activeScreen === 'history' && (
              <HistoryScreen history={renewalHistory} />
            )}
            {activeScreen === 'settings' && (
              <SettingsScreen
                scheduleData={scheduleData}
                scheduleLoading={scheduleLoading}
                scheduleLogs={scheduleLogs}
                onToggleSchedule={handleToggleSchedule}
                onRefreshSchedule={loadScheduleData}
                scheduleToggling={scheduleToggling}
              />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
