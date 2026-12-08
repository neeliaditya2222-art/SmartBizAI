import { useMemo, useState } from 'react'
import { AlertTriangle, Bot, CheckCircle2, Clock, Send, ShieldAlert, XCircle } from 'lucide-react'
import { useApiData } from '../hooks/useApiData'
import { dataService } from '../services/dataService'
import { Badge } from '../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'

const SUGGESTED_PROMPTS = [
  'Analyse my business performance and identify what needs improvement.',
  'Which products are at risk of stocking out in the next 14 days?',
  'How can we increase Average Order Value without hurting net margin?',
  'Identify our top repeat customer segments and churn risks.',
]

export function CommandCenterPage() {
  const {
    data: persistentApprovals,
    loading: approvalsLoading,
    error: approvalsError,
    reload: reloadApprovals,
  } = useApiData(dataService.getAgentApprovals)
  const {
    data: savedQueries,
    loading: queriesLoading,
    reload: reloadQueries,
  } = useApiData(dataService.getAgentQueries)
  const [prompt, setPrompt] = useState('')
  const [localHistory, setLocalHistory] = useState([])
  const [selectedEntryId, setSelectedEntryId] = useState(null)
  const [retrying, setRetrying] = useState(false)

  const history = useMemo(() => {
    const mappedSaved = Array.isArray(savedQueries)
      ? savedQueries.map((item) => ({
          id: item.queryId,
          queryId: item.queryId,
          prompt: item.question || item.promptText || 'Saved AI Query',
          timestamp: item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Saved',
          status: item.status === 'completed' ? 'Completed' : 'Partial / Failed',
          agentsInvolved: [
            'Manager Agent',
            ...(item.executionPlan?.selectedAgents || []),
            'Strategy Agent',
          ],
          executionPlan: item.executionPlan || null,
          specialistResults: item.specialistResults || [],
          partialFailureWarning: item.partialFailureWarning || null,
          strategy: item.strategy || null,
          recommendations: item.recommendations || [],
          approvalRequests: item.approvalRequests || [],
          trace: item.trace || null,
          previewSummary: item.strategy?.executiveSummary || 'Your business analysis is ready.',
        }))
      : []

    const seen = new Set(localHistory.map((h) => h.id))
    const merged = [...localHistory, ...mappedSaved.filter((m) => !seen.has(m.id))]
    return merged
  }, [localHistory, savedQueries])

  const selectedEntry = useMemo(
    () => history.find((h) => h.id === selectedEntryId) || history[0] || null,
    [history, selectedEntryId],
  )
  const [submitting, setSubmitting] = useState(false)
  const [retryingStrategy, setRetryingStrategy] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [lastFailedQuestion, setLastFailedQuestion] = useState(null)
  const [approvalBusyId, setApprovalBusyId] = useState(null)
  const [approvalFeedback, setApprovalFeedback] = useState(null)

  const submitQuestion = async (questionText) => {
    const trimmed = questionText.trim()
    if (!trimmed || submitting) return

    setSubmitting(true)
    setSubmitError(null)
    setLastFailedQuestion(null)
    setApprovalFeedback(null)

    try {
      const result = await dataService.runAgentQuery(trimmed)
      if (result?.queryId) {
        try {
          sessionStorage.setItem('smartbiz_last_query_id', result.queryId)
        } catch {
          // ignore storage errors
        }
      }

      const newEntry = {
        id: result.queryId || `msg-${Date.now()}`,
        queryId: result.queryId,
        prompt: trimmed,
        timestamp: new Date().toLocaleTimeString(),
        status: result.status === 'completed' ? 'Completed' : 'Partial / Failed',
        failedStage: result.failedStage || null,
        strategyError: result.strategyError || null,
        agentsInvolved: [
          'Manager Agent',
          ...(result.executionPlan?.selectedAgents || []),
          'Strategy Agent',
        ],
        executionPlan: result.executionPlan,
        specialistResults: result.specialistResults || [],
        partialFailureWarning: result.partialFailureWarning || null,
        strategy: result.strategy || null,
        recommendations: result.recommendations || [],
        approvalRequests: result.approvalRequests || [],
        trace: result.trace || null,
        previewSummary:
          result.strategy?.executiveSummary ||
          (result.failedStage === 'strategy'
            ? 'Strategy synthesis is temporarily unavailable. Specialist findings are preserved below.'
            : 'Your business analysis is ready.'),
      }

      setLocalHistory((prev) => [newEntry, ...prev])
      setSelectedEntryId(newEntry.id)
      setPrompt('')
    } catch (err) {
      setLastFailedQuestion(trimmed)
      const status = err?.status
      if (status === 401) setSubmitError('Session expired or unauthorized. Please sign in again.')
      else if (status === 403) setSubmitError('You do not have permission to run this action.')
      else if (status === 422 || status === 400) setSubmitError(err?.message || 'Invalid business question.')
      else setSubmitError(err?.message || 'Your request could not be completed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    await submitQuestion(prompt)
  }

  const handleRetryStrategy = async (queryId) => {
    if (!queryId || retryingStrategy || retrying) return
    setRetryingStrategy(true)
    setSubmitError(null)
    try {
      const updated = await dataService.retryStrategy(queryId)
      const updatedEntry = {
        id: updated.queryId,
        queryId: updated.queryId,
        prompt: selectedEntry?.prompt || updated.question || 'Business query',
        timestamp: new Date().toLocaleTimeString(),
        status: updated.status === 'completed' ? 'Completed' : 'Partial / Failed',
        failedStage: null,
        strategyError: null,
        agentsInvolved: [
          'Manager Agent',
          ...(updated.executionPlan?.selectedAgents || []),
          'Strategy Agent',
        ],
        executionPlan: updated.executionPlan,
        specialistResults: updated.specialistResults || [],
        partialFailureWarning: updated.partialFailureWarning || null,
        strategy: updated.strategy || null,
        recommendations: updated.recommendations || [],
        approvalRequests: updated.approvalRequests || [],
        trace: updated.trace || null,
        previewSummary: updated.strategy?.executiveSummary || 'Strategy synthesis completed.',
      }
      setLocalHistory((prev) => {
        const exists = prev.some((e) => e.id === updatedEntry.id)
        return exists ? prev.map((e) => (e.id === updatedEntry.id ? updatedEntry : e)) : [updatedEntry, ...prev]
      })
      setSelectedEntryId(updatedEntry.id)
      reloadQueries()
    } catch (err) {
      setSubmitError(err?.message || 'Failed to retry Strategy synthesis.')
    } finally {
      setRetryingStrategy(false)
    }
  }

  const handleRetryFailed = async (queryId) => {
    if (!queryId || retrying) return
    setRetrying(true)
    setSubmitError(null)
    try {
      const updated = await dataService.retryFailedAgents(queryId)
      const updatedEntry = {
        id: updated.queryId,
        queryId: updated.queryId,
        prompt: selectedEntry?.prompt || updated.question || 'Business query',
        timestamp: new Date().toLocaleTimeString(),
        status: updated.status === 'completed' ? 'Completed' : 'Partial / Failed',
        agentsInvolved: [
          'Manager Agent',
          ...(updated.executionPlan?.selectedAgents || []),
          'Strategy Agent',
        ],
        executionPlan: updated.executionPlan,
        specialistResults: updated.specialistResults || [],
        partialFailureWarning: updated.partialFailureWarning || null,
        strategy: updated.strategy || null,
        recommendations: updated.recommendations || [],
        approvalRequests: updated.approvalRequests || [],
        trace: updated.trace || null,
        previewSummary: updated.strategy?.executiveSummary || 'Your business analysis has been updated.',
      }
      setLocalHistory((prev) => {
        const exists = prev.some((e) => e.id === updatedEntry.id)
        return exists ? prev.map((e) => (e.id === updatedEntry.id ? updatedEntry : e)) : [updatedEntry, ...prev]
      })
      setSelectedEntryId(updatedEntry.id)
      reloadQueries()
    } catch (err) {
      setSubmitError(err?.message || 'Unable to update the analysis. Please try again.')
    } finally {
      setRetrying(false)
    }
  }

  const handleApprovalDecision = async (approvalId, decision) => {
    setApprovalBusyId(approvalId)
    setApprovalFeedback(null)
    try {
      const updated = await dataService.reviewAgentApproval(approvalId, decision)
      setLocalHistory((prev) =>
        prev.map((entry) => ({
          ...entry,
          approvalRequests: (entry.approvalRequests || []).map((a) =>
            String(a._id) === String(approvalId) ? { ...a, status: updated.status || decision } : a,
          ),
        })),
      )
      setApprovalFeedback({
        type: 'success',
        message: `Approval request marked as ${updated.status || decision}. No business-changing action was executed automatically.`,
      })
      reloadApprovals()
    } catch (err) {
      setApprovalFeedback({
        type: 'error',
        message: err?.message || 'Unable to record approval decision.',
      })
    } finally {
      setApprovalBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Business Assistant"
        description="Ask questions about your sales, inventory, finances, and customers."
      />

      {submitError && (
        <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <span>{submitError}</span>
          {lastFailedQuestion && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitQuestion(lastFailedQuestion)}
              className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {submitting ? 'Retrying Question...' : 'Retry Question'}
            </button>
          )}
        </div>
      )}

      {/* Prompt Input Card */}
      <Card>
        <CardHeader>
          <CardTitle subtitle="Ask a business question across sales, inventory, finance, or customer retention">
            Ask Your Business Assistant
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder='e.g. "Analyse my business performance and identify what needs improvement."'
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-900"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select a suggested question below or type your own request.
              </p>
              <button
                type="submit"
                disabled={!prompt.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                Ask Assistant
              </button>
            </div>
          </form>

          {/* Suggested Questions */}
          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Suggested Questions
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setPrompt(example)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Conversation History & Assistant Response */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle subtitle={queriesLoading ? 'Loading saved history...' : 'Your previous questions and answers'}>
              Conversation History
            </CardTitle>
            <Badge>{history.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {history.map((item) => {
              const isSelected = selectedEntry?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedEntryId(item.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200/80 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <p className="line-clamp-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.prompt}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {item.timestamp}
                    </span>
                    <Badge variant="default">{item.status}</Badge>
                  </div>
                </button>
              )
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle subtitle="Insights and recommendations for your business">
              Assistant Response
            </CardTitle>
            <Badge variant={selectedEntry?.queryId ? 'success' : 'warning'}>
              {selectedEntry?.queryId ? 'Analysis Complete' : 'Saved Result'}
            </Badge>
          </CardHeader>
          <CardContent>
            {submitting && (
              <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">
                Analyzing your business data...
              </div>
            )}

            {selectedEntry ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Selected Prompt
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                    {selectedEntry.prompt}
                  </p>
                </div>

                {selectedEntry.partialFailureWarning && (
                  <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>Some parts of this analysis could not be completed. You can retry the analysis.</span>
                    </div>
                    {selectedEntry.queryId && (
                      <button
                        type="button"
                        disabled={retrying}
                        onClick={() => handleRetryFailed(selectedEntry.queryId)}
                        className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        {retrying ? 'Retrying Analysis...' : 'Retry Analysis'}
                      </button>
                    )}
                  </div>
                )}

                {selectedEntry.specialistResults?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Business Findings
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {selectedEntry.specialistResults.map((spec) => (
                        <div
                          key={spec.agentKey}
                          className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase text-slate-900 dark:text-white">
                              {({ sales: 'Sales', inventory: 'Inventory', finance: 'Finance', customer_insights: 'Customer Insights', strategy: 'Business Strategy' }[spec.agentKey] || 'Business Insight')}
                            </span>
                            <Badge variant={spec.status === 'completed' ? 'success' : 'danger'}>
                              {spec.status === 'completed' ? 'Completed' : 'Temporarily Unavailable'}
                            </Badge>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                            {spec.finding?.summary || 'This business insight is temporarily unavailable.'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <Bot className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {selectedEntry.strategy
                            ? 'AI Assistant Response'
                            : selectedEntry.failedStage === 'strategy'
                              ? 'Summary Temporarily Unavailable'
                              : 'Business Summary'}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                          {selectedEntry.previewSummary}
                        </p>
                      </div>
                    </div>
                    {selectedEntry.failedStage === 'strategy' && selectedEntry.queryId && (
                      <button
                        type="button"
                        disabled={retryingStrategy || retrying}
                        onClick={() => handleRetryStrategy(selectedEntry.queryId)}
                        className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {retryingStrategy ? 'Retrying...' : 'Retry'}
                      </button>
                    )}
                  </div>
                </div>

                {selectedEntry.approvalRequests?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Approval Requests
                    </p>
                    {approvalFeedback && (
                      <div
                        className={`rounded-lg border px-3 py-2 text-xs ${
                          approvalFeedback.type === 'success'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                            : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300'
                        }`}
                      >
                        {approvalFeedback.message}
                      </div>
                    )}
                    {selectedEntry.approvalRequests.map((reqItem) => {
                      const isPending = reqItem.status === 'pending'
                      const isBusy = approvalBusyId === reqItem._id
                      return (
                        <div
                          key={reqItem._id}
                          className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <ShieldAlert className="h-4 w-4 text-amber-500" />
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                {reqItem.actionSummary}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-500">
                              Status: <strong className="uppercase">{reqItem.status}</strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!isPending || isBusy}
                              onClick={() => handleApprovalDecision(reqItem._id, 'approved')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={!isPending || isBusy}
                              onClick={() => handleApprovalDecision(reqItem._id, 'rejected')}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Select a prompt from the history to inspect its layout.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Persistent Approval Queue */}
      <Card>
        <CardHeader>
          <CardTitle subtitle="Persistent approval requests stored for your business">
            Pending &amp; Recent Approval Requests
          </CardTitle>
          <Badge variant="default">{(persistentApprovals || []).length}</Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          {approvalsLoading && (
            <p className="text-xs text-slate-500">Loading approval requests...</p>
          )}
          {approvalsError && (
            <p className="text-xs text-red-600 dark:text-red-400">{approvalsError}</p>
          )}
          {!approvalsLoading && !approvalsError && (persistentApprovals || []).length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No approval requests found for this business yet.
            </p>
          )}
          {(persistentApprovals || []).map((item) => {
            const isPending = item.status === 'pending'
            const isBusy = approvalBusyId === item._id
            return (
              <div
                key={item._id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-500" />
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {item.actionSummary}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Type: {item.actionType} • Status: <strong className="uppercase">{item.status}</strong>
                    {item.createdAt ? ` • ${new Date(item.createdAt).toLocaleString()}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!isPending || isBusy}
                    onClick={() => handleApprovalDecision(item._id, 'approved')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={!isPending || isBusy}
                    onClick={() => handleApprovalDecision(item._id, 'rejected')}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}









