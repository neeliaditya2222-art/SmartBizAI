# SmartBiz AI — `theLook eCommerce` ETL Pipeline

> **Note:** `theLook eCommerce` (`bigquery-public-data.thelook_ecommerce`) is a fictional, programmatically generated dataset created by Looker/Google Cloud. Operating expenses (`SYNTH-OPEX-*`) are clearly labelled synthetic supplements.

## 1. BigQuery Export Queries (12-Month Subset)

Export these 6 CSV files into `database/mongodb/data/thelook/` (gitignored):

1. `distribution_centers.csv`:
   ```sql
   SELECT id, name, latitude, longitude
   FROM `bigquery-public-data.thelook_ecommerce.distribution_centers`;
   ```
2. `products.csv`:
   ```sql
   SELECT id, cost, category, name, brand, retail_price, department, sku, distribution_center_id
   FROM `bigquery-public-data.thelook_ecommerce.products`;
   ```
3. `orders.csv` (deterministic 12-month subset `2024-01-01` through `2024-12-31`, max 5,000 orders):
   ```sql
   SELECT order_id, user_id, status, created_at, returned_at, shipped_at, delivered_at, num_of_item
   FROM `bigquery-public-data.thelook_ecommerce.orders`
   WHERE created_at >= '2024-01-01 00:00:00 UTC'
     AND created_at < '2025-01-01 00:00:00 UTC'
   ORDER BY created_at ASC, order_id ASC
   LIMIT 5000;
   ```
4. `order_items.csv` (aligned to the exact same deterministic `selected_orders` set):
   ```sql
   WITH selected_orders AS (
     SELECT order_id
     FROM `bigquery-public-data.thelook_ecommerce.orders`
     WHERE created_at >= '2024-01-01 00:00:00 UTC'
       AND created_at < '2025-01-01 00:00:00 UTC'
     ORDER BY created_at ASC, order_id ASC
     LIMIT 5000
   )
   SELECT oi.id, oi.order_id, oi.user_id, oi.product_id, oi.inventory_item_id, oi.status, oi.created_at, oi.returned_at, oi.sale_price
   FROM `bigquery-public-data.thelook_ecommerce.order_items` AS oi
   INNER JOIN selected_orders AS so
     ON oi.order_id = so.order_id;
   ```
5. `users.csv`:
   ```sql
   SELECT id, first_name, last_name, email, city, state, country, created_at
   FROM `bigquery-public-data.thelook_ecommerce.users`;
   ```
6. `inventory_items.csv` (point-in-time stock as of `2024-12-31 23:59:59.999999 UTC`):
   ```sql
   SELECT id, product_id, created_at, sold_at, cost, product_distribution_center_id
   FROM `bigquery-public-data.thelook_ecommerce.inventory_items`
   WHERE created_at <= '2024-12-31 23:59:59.999999 UTC'
     AND (sold_at IS NULL OR sold_at > '2024-12-31 23:59:59.999999 UTC');
   ```

## 2. Dry-Run Execution

```powershell
node database/mongodb/etl/importTheLook.js
```
