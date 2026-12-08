import { ObjectId } from 'mongodb'

/**
 * Execution trace store for agent_queries, agent_tasks, and agent_execution_logs.
 * Supports optional MongoDB persistence; defaults to in-memory trace for dry/mocked runs.
 */
function asObjectId(val) {
  if (val instanceof ObjectId) return val
  return ObjectId.isValid(val) ? new ObjectId(val) : val
}

export function createTraceStore(db = null) {
  const queries = []
  const tasks = []
  const logs = []

  return {
    async createQuery({ businessId, promptText, status = 'queued' }) {
      const doc = {
        _id: new ObjectId(),
        businessId: asObjectId(businessId),
        promptText,
        status,
        createdAt: new Date(),
      }
      queries.push(doc)
      if (db) await db.collection('agent_queries').insertOne(doc)
      return doc
    },

    async updateQuery(queryId, updates) {
      const target = queries.find((q) => String(q._id) === String(queryId))
      if (target) Object.assign(target, updates)
      if (db) {
        await db.collection('agent_queries').updateOne({ _id: queryId }, { $set: updates })
      }
    },

    async createTask({ businessId, queryId, agentId, agentKey, taskTitle, status = 'queued' }) {
      const doc = {
        _id: new ObjectId(),
        businessId: asObjectId(businessId),
        queryId: asObjectId(queryId),
        agentId: agentId ? asObjectId(agentId) : new ObjectId(),
        agentKey,
        taskTitle,
        status,
        startedAt: new Date(),
        createdAt: new Date(),
      }
      tasks.push(doc)
      if (db) {
        const dbDoc = { ...doc }
        delete dbDoc.agentKey
        await db.collection('agent_tasks').insertOne(dbDoc)
      }
      return doc
    },

    async updateTask(taskId, updates) {
      const target = tasks.find((t) => String(t._id) === String(taskId))
      if (target) Object.assign(target, updates)
      if (db) {
        await db.collection('agent_tasks').updateOne({ _id: taskId }, { $set: updates })
      }
    },

    async appendLog({ businessId, taskId, agentId, agentKey, logType, message, payload = null }) {
      const doc = {
        _id: new ObjectId(),
        businessId: asObjectId(businessId),
        taskId: asObjectId(taskId),
        agentId: agentId ? asObjectId(agentId) : new ObjectId(),
        agentKey,
        logType,
        message,
        ...(payload ? { payload } : {}),
        createdAt: new Date(),
      }
      logs.push(doc)
      if (db) {
        const dbDoc = { ...doc }
        delete dbDoc.agentKey
        delete dbDoc.payload
        if (dbDoc.logType === 'tool_result') dbDoc.logType = 'tool_observation'
        if (dbDoc.logType === 'reasoning') dbDoc.logType = 'planning_summary'
        await db.collection('agent_execution_logs').insertOne(dbDoc)
      }
      return doc
    },

    getSnapshot() {
      return { queries: [...queries], tasks: [...tasks], logs: [...logs] }
    },

    async getQueryTraceById({ queryId, businessId }) {
      const cachedQuery = queries.find(
        (q) => String(q._id) === String(queryId) && String(q.businessId) === String(businessId),
      )
      if (cachedQuery) {
        const qTasks = tasks.filter((t) => String(t.queryId) === String(queryId))
        const taskIds = new Set(qTasks.map((t) => String(t._id)))
        const qLogs = logs.filter((l) => taskIds.has(String(l.taskId)))
        return { query: cachedQuery, tasks: qTasks, logs: qLogs }
      }

      if (!db) return null

      const qObjId = ObjectId.isValid(queryId) ? new ObjectId(queryId) : queryId
      const bObjId = ObjectId.isValid(businessId) ? new ObjectId(businessId) : businessId
      const queryDoc = await db.collection('agent_queries').findOne({ _id: qObjId, businessId: bObjId })
      if (!queryDoc) return null

      const qTasks = await db
        .collection('agent_tasks')
        .find({ queryId: queryDoc._id, businessId: bObjId })
        .sort({ createdAt: 1 })
        .toArray()
      const taskIds = qTasks.map((t) => t._id)
      const qLogs =
        taskIds.length > 0
          ? await db
              .collection('agent_execution_logs')
              .find({ taskId: { $in: taskIds }, businessId: bObjId })
              .sort({ createdAt: 1 })
              .toArray()
          : []

      return { query: queryDoc, tasks: qTasks, logs: qLogs }
    },

    async listQueriesByBusiness({ businessId, limit = 20 } = {}) {
      if (!db) {
        const matched = queries
          .filter((q) => String(q.businessId) === String(businessId))
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, limit)
        return matched.map((q) => {
          const qTasks = tasks.filter((t) => String(t.queryId) === String(q._id))
          const taskIds = new Set(qTasks.map((t) => String(t._id)))
          const qLogs = logs.filter((l) => taskIds.has(String(l.taskId)))
          return { query: q, tasks: qTasks, logs: qLogs, recommendations: [], approvalRequests: [] }
        })
      }

      const bObjId = asObjectId(businessId)
      const qDocs = await db
        .collection('agent_queries')
        .find({ businessId: bObjId })
        .sort({ createdAt: -1 })
        .limit(limit)
        .toArray()

      if (qDocs.length === 0) return []
      const qIds = qDocs.map((q) => q._id)

      const [allTasks, allRecs, allApprovals] = await Promise.all([
        db.collection('agent_tasks').find({ queryId: { $in: qIds }, businessId: bObjId }).sort({ createdAt: 1 }).toArray(),
        db.collection('recommendations').find({ queryId: { $in: qIds }, businessId: bObjId }).sort({ createdAt: -1 }).toArray(),
        db.collection('agent_approval_requests').find({ queryId: { $in: qIds }, businessId: bObjId }).sort({ createdAt: -1 }).toArray(),
      ])

      const taskIds = allTasks.map((t) => t._id)
      const allLogs =
        taskIds.length > 0
          ? await db.collection('agent_execution_logs').find({ taskId: { $in: taskIds }, businessId: bObjId }).sort({ createdAt: 1 }).toArray()
          : []

      return qDocs.map((q) => {
        const qTasks = allTasks.filter((t) => String(t.queryId) === String(q._id))
        const tIdSet = new Set(qTasks.map((t) => String(t._id)))
        return {
          query: q,
          tasks: qTasks,
          logs: allLogs.filter((l) => tIdSet.has(String(l.taskId))),
          recommendations: allRecs.filter((r) => String(r.queryId) === String(q._id)),
          approvalRequests: allApprovals.filter((a) => String(a.queryId) === String(q._id)),
        }
      })
    },
  }
}
