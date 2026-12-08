import { pathToFileURL } from 'node:url'

/**
 * Defines all 19 SmartBiz AI MongoDB collections, $jsonSchema validators,
 * and compound business-scoped indexes.
 *
 * Security Note: Indexes optimize queries and enforce uniqueness, but tenant
 * isolation MUST be enforced in the Express repository layer using req.auth.businessId.
 */

export const COLLECTION_DEFINITIONS = [
  {
    name: 'businesses',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['name', 'reportingCurrency', 'timezone', 'createdAt', 'updatedAt'],
        properties: {
          name: { bsonType: 'string', minLength: 1, maxLength: 160 },
          industry: { bsonType: ['string', 'null'] },
          reportingCurrency: { bsonType: 'string', minLength: 3, maxLength: 3 },
          timezone: { bsonType: 'string', minLength: 1 },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [{ key: { name: 1 }, options: { name: 'idx_businesses_name' } }],
  },
  {
    name: 'users',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'fullName', 'email', 'passwordHash', 'role', 'isActive', 'createdAt', 'updatedAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          fullName: { bsonType: 'string', minLength: 1, maxLength: 120 },
          email: { bsonType: 'string', minLength: 3, maxLength: 255 },
          passwordHash: { bsonType: 'string', minLength: 20 },
          role: { enum: ['owner', 'admin', 'analyst', 'viewer'] },
          isActive: { bsonType: 'bool' },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { email: 1 }, options: { unique: true, name: 'uq_users_email' } },
      { key: { businessId: 1, isActive: 1 }, options: { name: 'idx_users_business_active' } },
    ],
  },
  {
    name: 'categories',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'name', 'slug', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          name: { bsonType: 'string', minLength: 1, maxLength: 100 },
          slug: { bsonType: 'string', minLength: 1, maxLength: 100 },
          colorHex: { bsonType: ['string', 'null'] },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, slug: 1 }, options: { unique: true, name: 'uq_categories_business_slug' } },
    ],
  },
  {
    name: 'products',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'categoryId', 'productCode', 'sku', 'name', 'unitPrice', 'unitCost', 'isActive', 'createdAt', 'updatedAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          categoryId: { bsonType: 'objectId' },
          productCode: { bsonType: 'string', minLength: 1, maxLength: 32 },
          sku: { bsonType: 'string', minLength: 1, maxLength: 64 },
          name: { bsonType: 'string', minLength: 1, maxLength: 200 },
          unitPrice: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          unitCost: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          supplierName: { bsonType: ['string', 'null'] },
          rating: { bsonType: ['double', 'int', 'decimal', 'null'], minimum: 0, maximum: 5 },
          imageUrl: { bsonType: ['string', 'null'] },
          isActive: { bsonType: 'bool' },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, productCode: 1 }, options: { unique: true, name: 'uq_products_business_code' } },
      { key: { businessId: 1, sku: 1 }, options: { unique: true, name: 'uq_products_business_sku' } },
      { key: { businessId: 1, categoryId: 1 }, options: { name: 'idx_products_business_category' } },
    ],
  },
  {
    name: 'warehouses',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'warehouseCode', 'name', 'isDefault', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          warehouseCode: { bsonType: 'string', minLength: 1, maxLength: 32 },
          name: { bsonType: 'string', minLength: 1, maxLength: 120 },
          location: { bsonType: ['string', 'null'] },
          isDefault: { bsonType: 'bool' },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, warehouseCode: 1 }, options: { unique: true, name: 'uq_warehouses_business_code' } },
    ],
  },
  {
    name: 'inventory',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'productId', 'warehouseId', 'quantityAvailable', 'quantityReserved', 'reorderLevel', 'reorderQuantity', 'updatedAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          productId: { bsonType: 'objectId' },
          warehouseId: { bsonType: 'objectId' },
          quantityAvailable: { bsonType: 'int', minimum: 0 },
          quantityReserved: { bsonType: 'int', minimum: 0 },
          reorderLevel: { bsonType: 'int', minimum: 0 },
          reorderQuantity: { bsonType: 'int', minimum: 1 },
          lastRestockedAt: { bsonType: ['date', 'null'] },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, productId: 1, warehouseId: 1 }, options: { unique: true, name: 'uq_inventory_product_warehouse' } },
      { key: { businessId: 1, quantityAvailable: 1, reorderLevel: 1 }, options: { name: 'idx_inventory_stock_levels' } },
    ],
  },
  {
    name: 'inventory_movements',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'inventoryId', 'movementType', 'availableDelta', 'reservedDelta', 'availableBalanceAfter', 'reservedBalanceAfter', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          inventoryId: { bsonType: 'objectId' },
          movementType: { enum: ['opening_balance', 'inbound', 'sale', 'reservation', 'release', 'adjustment', 'return'] },
          idempotencyKey: { bsonType: ['string', 'null'] },
          availableDelta: { bsonType: 'int' },
          reservedDelta: { bsonType: 'int' },
          availableBalanceAfter: { bsonType: 'int', minimum: 0 },
          reservedBalanceAfter: { bsonType: 'int', minimum: 0 },
          referenceType: { bsonType: ['string', 'null'] },
          referenceId: { bsonType: ['objectId', 'null'] },
          notes: { bsonType: ['string', 'null'] },
          createdByUserId: { bsonType: ['objectId', 'null'] },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      {
        key: { businessId: 1, idempotencyKey: 1 },
        options: {
          unique: true,
          name: 'uq_inventory_movements_idempotency',
          partialFilterExpression: { idempotencyKey: { $type: 'string' } },
        },
      },
      { key: { businessId: 1, inventoryId: 1, createdAt: -1 }, options: { name: 'idx_inventory_movements_ledger' } },
    ],
  },
  {
    name: 'customers',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'customerCode', 'fullName', 'email', 'segment', 'createdAt', 'updatedAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          customerCode: { bsonType: 'string', minLength: 1, maxLength: 32 },
          fullName: { bsonType: 'string', minLength: 1, maxLength: 160 },
          email: { bsonType: 'string', minLength: 3, maxLength: 255 },
          location: { bsonType: ['string', 'null'] },
          segment: { enum: ['VIP Champions', 'Loyal Repeat', 'Growth Potential', 'At-Risk'] },
          preferredCategoryId: { bsonType: ['objectId', 'null'] },
          firstOrderAt: { bsonType: ['date', 'null'] },
          lastOrderAt: { bsonType: ['date', 'null'] },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, customerCode: 1 }, options: { unique: true, name: 'uq_customers_business_code' } },
      { key: { businessId: 1, email: 1 }, options: { unique: true, name: 'uq_customers_business_email' } },
      { key: { businessId: 1, segment: 1 }, options: { name: 'idx_customers_business_segment' } },
      { key: { businessId: 1, lastOrderAt: -1 }, options: { name: 'idx_customers_business_last_order' } },
    ],
  },
  {
    name: 'orders',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'customerId', 'orderNumber', 'status', 'items', 'subtotalAmount', 'discountAmount', 'shippingAmount', 'taxAmount', 'totalAmount', 'refundedAmount', 'refundedTaxAmount', 'refundedShippingAmount', 'orderedAt', 'createdAt', 'updatedAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          customerId: { bsonType: 'objectId' },
          orderNumber: { bsonType: 'string', minLength: 1, maxLength: 32 },
          status: { enum: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Partially Refunded', 'Refunded'] },
          items: {
            bsonType: 'array',
            minItems: 1,
            items: {
              bsonType: 'object',
              required: ['orderItemId', 'productId', 'quantity', 'unitPrice', 'unitCost', 'discountAllocated', 'lineTotal'],
              properties: {
                orderItemId: { bsonType: 'objectId' },
                productId: { bsonType: 'objectId' },
                sku: { bsonType: ['string', 'null'] },
                productName: { bsonType: ['string', 'null'] },
                quantity: { bsonType: 'int', minimum: 1 },
                unitPrice: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
                unitCost: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
                discountAllocated: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
                lineTotal: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
              },
            },
          },
          subtotalAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          discountAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          shippingAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          taxAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          totalAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          refundedAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          refundedTaxAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          refundedShippingAmount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          orderedAt: { bsonType: 'date' },
          fulfilledAt: { bsonType: ['date', 'null'] },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, orderNumber: 1 }, options: { unique: true, name: 'uq_orders_business_number' } },
      { key: { businessId: 1, orderedAt: -1 }, options: { name: 'idx_orders_business_ordered_at' } },
      { key: { businessId: 1, customerId: 1, orderedAt: -1 }, options: { name: 'idx_orders_business_customer' } },
    ],
  },
  {
    name: 'sales_records',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'orderId', 'orderItemId', 'productId', 'categoryId', 'customerId', 'recordType', 'idempotencyKey', 'quantity', 'unitPriceSnapshot', 'unitCostSnapshot', 'grossRevenue', 'cogsAmount', 'grossProfit', 'recordedAt', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          orderId: { bsonType: 'objectId' },
          orderItemId: { bsonType: 'objectId' },
          productId: { bsonType: 'objectId' },
          categoryId: { bsonType: 'objectId' },
          customerId: { bsonType: 'objectId' },
          recordType: { enum: ['sale', 'refund'] },
          idempotencyKey: { bsonType: 'string', minLength: 1, maxLength: 128 },
          refundReference: { bsonType: ['string', 'null'] },
          quantity: { bsonType: 'int' },
          unitPriceSnapshot: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          unitCostSnapshot: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          grossRevenue: { bsonType: ['double', 'int', 'decimal'] },
          cogsAmount: { bsonType: ['double', 'int', 'decimal'] },
          grossProfit: { bsonType: ['double', 'int', 'decimal'] },
          recordedAt: { bsonType: 'date' },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, idempotencyKey: 1 }, options: { unique: true, name: 'uq_sales_records_idempotency' } },
      {
        key: { businessId: 1, orderItemId: 1 },
        options: {
          unique: true,
          name: 'uq_sales_records_single_sale',
          partialFilterExpression: { recordType: 'sale' },
        },
      },
      { key: { businessId: 1, recordedAt: -1 }, options: { name: 'idx_sales_records_recorded_at' } },
      { key: { businessId: 1, orderId: 1, recordType: 1 }, options: { name: 'idx_sales_records_order_type' } },
    ],
  },
  {
    name: 'expense_categories',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'name', 'expenseType', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          name: { bsonType: 'string', minLength: 1, maxLength: 120 },
          expenseType: { enum: ['cogs', 'marketing', 'fulfillment', 'operations', 'platform'] },
          colorHex: { bsonType: ['string', 'null'] },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, name: 1 }, options: { unique: true, name: 'uq_expense_categories_business_name' } },
    ],
  },
  {
    name: 'expenses',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'expenseCategoryId', 'description', 'amount', 'incurredAt', 'createdAt', 'updatedAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          expenseCategoryId: { bsonType: 'objectId' },
          description: { bsonType: 'string', minLength: 1, maxLength: 255 },
          amount: { bsonType: ['double', 'int', 'decimal'], minimum: 0 },
          incurredAt: { bsonType: 'date' },
          vendorName: { bsonType: ['string', 'null'] },
          referenceCode: { bsonType: ['string', 'null'] },
          createdByUserId: { bsonType: ['objectId', 'null'] },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, incurredAt: -1 }, options: { name: 'idx_expenses_business_incurred_at' } },
      { key: { businessId: 1, expenseCategoryId: 1, incurredAt: -1 }, options: { name: 'idx_expenses_business_category' } },
    ],
  },
  {
    name: 'agents',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['agentKey', 'name', 'role', 'responsibility', 'description', 'status', 'updatedAt'],
        properties: {
          agentKey: { bsonType: 'string', minLength: 1, maxLength: 48 },
          name: { bsonType: 'string', minLength: 1, maxLength: 80 },
          role: { bsonType: 'string', minLength: 1, maxLength: 120 },
          responsibility: { bsonType: 'string' },
          description: { bsonType: 'string' },
          status: { enum: ['Active', 'Analyzing', 'Monitoring', 'Idle', 'Offline'] },
          accentColor: { bsonType: ['string', 'null'] },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { agentKey: 1 }, options: { unique: true, name: 'uq_agents_key' } },
      { key: { name: 1 }, options: { unique: true, name: 'uq_agents_name' } },
    ],
  },
  {
    name: 'agent_queries',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'promptText', 'status', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          userId: { bsonType: ['objectId', 'null'] },
          promptText: { bsonType: 'string', minLength: 1 },
          status: { enum: ['queued', 'running', 'awaiting_approval', 'completed', 'failed'] },
          finalResponse: { bsonType: ['string', 'null'] },
          errorMessage: { bsonType: ['string', 'null'] },
          startedAt: { bsonType: ['date', 'null'] },
          completedAt: { bsonType: ['date', 'null'] },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, createdAt: -1 }, options: { name: 'idx_agent_queries_business_created' } },
    ],
  },
  {
    name: 'agent_tasks',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'queryId', 'agentId', 'taskTitle', 'status', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          queryId: { bsonType: 'objectId' },
          agentId: { bsonType: 'objectId' },
          parentTaskId: { bsonType: ['objectId', 'null'] },
          taskTitle: { bsonType: 'string', minLength: 1, maxLength: 200 },
          status: { enum: ['pending', 'running', 'completed', 'failed'] },
          inputPayload: { bsonType: 'object' },
          outputPayload: { bsonType: ['object', 'null'] },
          latencyMs: { bsonType: ['int', 'null'], minimum: 0 },
          errorMessage: { bsonType: ['string', 'null'] },
          createdAt: { bsonType: 'date' },
          completedAt: { bsonType: ['date', 'null'] },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, queryId: 1, status: 1 }, options: { name: 'idx_agent_tasks_query_status' } },
    ],
  },
  {
    name: 'agent_execution_logs',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'taskId', 'agentId', 'logType', 'message', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          taskId: { bsonType: 'objectId' },
          agentId: { bsonType: 'objectId' },
          logType: { enum: ['planning_summary', 'tool_call', 'tool_observation', 'handoff', 'error'] },
          toolName: { bsonType: ['string', 'null'] },
          toolInput: { bsonType: ['object', 'null'] },
          toolOutput: { bsonType: ['object', 'null'] },
          message: { bsonType: 'string', minLength: 1 },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, taskId: 1, createdAt: 1 }, options: { name: 'idx_agent_logs_task_created' } },
    ],
  },
  {
    name: 'agent_approval_requests',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'queryId', 'taskId', 'requestedByAgentId', 'actionType', 'actionSummary', 'proposedPayload', 'status', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          queryId: { bsonType: 'objectId' },
          taskId: { bsonType: 'objectId' },
          requestedByAgentId: { bsonType: 'objectId' },
          actionType: { bsonType: 'string', minLength: 1, maxLength: 64 },
          actionSummary: { bsonType: 'string', minLength: 1 },
          proposedPayload: { bsonType: 'object' },
          status: { enum: ['pending', 'approved', 'rejected', 'expired'] },
          reviewedByUserId: { bsonType: ['objectId', 'null'] },
          reviewedAt: { bsonType: ['date', 'null'] },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      {
        key: { businessId: 1, createdAt: -1 },
        options: {
          name: 'idx_agent_approvals_pending',
          partialFilterExpression: { status: 'pending' },
        },
      },
    ],
  },
  {
    name: 'recommendations',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'recommendationCode', 'title', 'category', 'priority', 'status', 'problemIdentified', 'supportingData', 'suggestedAction', 'expectedImpact', 'confidenceScore', 'collaboratingAgents', 'createdAt', 'updatedAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          recommendationCode: { bsonType: 'string', minLength: 1, maxLength: 32 },
          queryId: { bsonType: ['objectId', 'null'] },
          title: { bsonType: 'string', minLength: 1, maxLength: 200 },
          category: { bsonType: 'string', minLength: 1, maxLength: 80 },
          priority: { enum: ['High', 'Medium', 'Low'] },
          status: { enum: ['Pending Review', 'In Progress', 'Implemented', 'Dismissed'] },
          problemIdentified: { bsonType: 'string' },
          supportingData: { bsonType: 'array', items: { bsonType: 'string' } },
          suggestedAction: { bsonType: 'string' },
          expectedImpact: { bsonType: 'string' },
          confidenceScore: { bsonType: 'int', minimum: 0, maximum: 100 },
          uncertaintyNote: { bsonType: ['string', 'null'] },
          collaboratingAgents: {
            bsonType: 'array',
            items: {
              bsonType: 'object',
              required: ['agentKey', 'name'],
              properties: {
                agentId: { bsonType: ['objectId', 'null'] },
                agentKey: { bsonType: 'string' },
                name: { bsonType: 'string' },
              },
            },
          },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, recommendationCode: 1 }, options: { unique: true, name: 'uq_recommendations_business_code' } },
      { key: { businessId: 1, priority: 1, status: 1 }, options: { name: 'idx_recommendations_priority_status' } },
    ],
  },
  {
    name: 'reports',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['businessId', 'reportCode', 'title', 'category', 'periodLabel', 'summary', 'metricsSnapshot', 'generatedAt', 'createdAt'],
        properties: {
          businessId: { bsonType: 'objectId' },
          reportCode: { bsonType: 'string', minLength: 1, maxLength: 32 },
          title: { bsonType: 'string', minLength: 1, maxLength: 200 },
          category: { enum: ['Sales', 'Inventory', 'Financial', 'Customer'] },
          periodLabel: { bsonType: 'string', minLength: 1, maxLength: 80 },
          generatedByAgentId: { bsonType: ['objectId', 'null'] },
          summary: { bsonType: 'string' },
          metricsSnapshot: { bsonType: 'array' },
          generatedAt: { bsonType: 'date' },
          createdAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { key: { businessId: 1, reportCode: 1 }, options: { unique: true, name: 'uq_reports_business_code' } },
      { key: { businessId: 1, category: 1, generatedAt: -1 }, options: { name: 'idx_reports_category_generated' } },
    ],
  },
]

export async function setupMongoCollectionsAndIndexes(db) {
  const existing = await db.listCollections({}, { nameOnly: true }).toArray()
  const existingNames = new Set(existing.map((c) => c.name))
  const summary = []

  for (const def of COLLECTION_DEFINITIONS) {
    if (!existingNames.has(def.name)) {
      await db.createCollection(def.name, {
        validator: def.validator,
        validationLevel: 'strict',
        validationAction: 'error',
      })
    } else {
      await db.command({
        collMod: def.name,
        validator: def.validator,
        validationLevel: 'strict',
        validationAction: 'error',
      })
    }

    const collection = db.collection(def.name)
    for (const idx of def.indexes) {
      await collection.createIndex(idx.key, idx.options)
    }

    summary.push({
      collection: def.name,
      indexesEnsured: def.indexes.length,
    })
  }

  return summary
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  await import('../../server/src/config/env.js')
  const { pingMongo, getDb, closeMongo } = await import('../../server/src/config/mongodb.js')
  try {
    await pingMongo()
    const db = await getDb()
    const result = await setupMongoCollectionsAndIndexes(db)
    console.log(JSON.stringify({ ok: true, collectionsCount: result.length, result }, null, 2))
  } finally {
    await closeMongo()
  }
}
