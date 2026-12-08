import { z } from 'zod'

export const idParamSchema = z.object({
  id: z.string().trim().min(1, 'Resource ID is required'),
})

export const productsQuerySchema = z.object({
  category: z.string().trim().optional(),
  search: z.string().trim().optional(),
})

export const inventoryQuerySchema = z.object({
  category: z.string().trim().optional(),
  status: z.enum(['All', 'In Stock', 'Low Stock', 'Out of Stock']).optional(),
  search: z.string().trim().optional(),
})

export const ordersQuerySchema = z.object({
  status: z.enum(['All', 'Delivered', 'Shipped', 'Processing', 'Pending']).optional(),
  category: z.string().trim().optional(),
})

export const customersQuerySchema = z.object({
  segment: z
    .enum(['All', 'VIP Champions', 'Loyal Repeat', 'Growth Potential', 'At-Risk'])
    .optional(),
  search: z.string().trim().optional(),
})

export const recommendationsQuerySchema = z.object({
  priority: z.enum(['All', 'High', 'Medium', 'Low']).optional(),
})

export const reportsQuerySchema = z.object({
  category: z.enum(['All', 'Sales', 'Inventory', 'Financial', 'Customer']).optional(),
})
