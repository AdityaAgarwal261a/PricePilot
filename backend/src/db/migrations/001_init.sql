-- Migration 001: PricePilot MySQL / MariaDB Schema (XAMPP localhost:3306)

-- 1. Categories
CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  icon_name VARCHAR(64) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Products (Canonical identity with normalized variant fields)
CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  brand VARCHAR(100) NOT NULL,
  model_number VARCHAR(120) NOT NULL,
  mpn VARCHAR(120) NULL,
  ram_gb INT NULL,
  storage_gb INT NULL,
  screen_size_inches DECIMAL(5,2) NULL,
  color VARCHAR(80) NULL,
  variant_label VARCHAR(180) NOT NULL,
  variant_key VARCHAR(255) NOT NULL,
  specifications_json LONGTEXT NOT NULL,
  image_url VARCHAR(512) NOT NULL,
  description TEXT NOT NULL,
  is_trending TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  data_source ENUM('sample', 'verified_api') NOT NULL DEFAULT 'sample',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  UNIQUE KEY uq_product_identity (brand, model_number, variant_key),
  INDEX idx_products_category_active (category_id, is_active),
  INDEX idx_products_brand_model (brand, model_number),
  INDEX idx_products_mpn (mpn)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Retailers
CREATE TABLE retailers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  website_url VARCHAR(512) NOT NULL,
  adapter_key VARCHAR(120) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Product Listings
CREATE TABLE product_listings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  retailer_id INT NOT NULL,
  retailer_sku VARCHAR(160) NULL,
  seller_name VARCHAR(160) NOT NULL DEFAULT 'Official / Featured',
  price_paise BIGINT NOT NULL,
  original_price_paise BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  availability ENUM('in_stock', 'limited_stock', 'out_of_stock') NOT NULL DEFAULT 'in_stock',
  product_url VARCHAR(1024) NOT NULL,
  data_source ENUM('sample', 'verified_api') NOT NULL DEFAULT 'sample',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_checked_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_listings_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_listings_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id) ON DELETE RESTRICT,
  UNIQUE KEY uq_listing_product_retailer (product_id, retailer_id),
  INDEX idx_listings_product_avail_price (product_id, availability, price_paise)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Product Matches (Future automated retailer matching)
CREATE TABLE product_matches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  retailer_id INT NOT NULL,
  retailer_sku VARCHAR(160) NOT NULL,
  product_id INT NOT NULL,
  confidence DECIMAL(4,3) NOT NULL,
  status ENUM('confirmed', 'suggested', 'rejected') NOT NULL DEFAULT 'suggested',
  match_source ENUM('manual', 'rule_based', 'api_gtin') NOT NULL DEFAULT 'manual',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_matches_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_matches_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE KEY uq_match_retailer_sku (retailer_id, retailer_sku),
  INDEX idx_matches_product_status (product_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Price History (Immutable timestamped observations)
CREATE TABLE price_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  retailer_id INT NOT NULL,
  listing_id INT NULL,
  price_paise BIGINT NOT NULL,
  original_price_paise BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  availability ENUM('in_stock', 'limited_stock', 'out_of_stock') NOT NULL DEFAULT 'in_stock',
  data_source ENUM('sample', 'verified_api') NOT NULL DEFAULT 'sample',
  recorded_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_history_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_history_listing FOREIGN KEY (listing_id) REFERENCES product_listings(id) ON DELETE SET NULL,
  INDEX idx_history_product_time (product_id, recorded_at),
  INDEX idx_history_product_source (product_id, data_source, recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Users (Self-hosted authentication)
CREATE TABLE users (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  notifications_enabled TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. User Sessions (Revocable SHA-256 hashed Bearer tokens)
CREATE TABLE user_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Wishlists (Target price derived from price_alerts)
CREATE TABLE wishlists (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NULL,
  product_id INT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_wishlists_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_wishlists_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE KEY uq_wishlists_user_product (user_id, product_id),
  INDEX idx_wishlists_user_time (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Price Alerts (Single source of truth for target prices & timer intervals)
CREATE TABLE price_alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NULL,
  product_id INT NOT NULL,
  target_price_paise BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM('active', 'triggered', 'paused') NOT NULL DEFAULT 'active',
  check_interval_minutes INT NOT NULL DEFAULT 15,
  next_check_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_checked_at DATETIME(3) NULL,
  last_triggered_price_paise BIGINT NULL,
  last_triggered_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_alerts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_alerts_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_alerts_status_product (status, product_id),
  INDEX idx_alerts_timer_due (status, next_check_at),
  INDEX idx_alerts_user (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Notifications (event_key = "alert:{alertId}:obs:{priceHistoryId}")
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NULL,
  alert_id INT NULL,
  product_id INT NOT NULL,
  retailer_id INT NOT NULL,
  price_history_id INT NULL,
  previous_price_paise BIGINT NOT NULL,
  current_price_paise BIGINT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  read_at DATETIME(3) NULL,
  event_key VARCHAR(160) NOT NULL UNIQUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_alert FOREIGN KEY (alert_id) REFERENCES price_alerts(id) ON DELETE SET NULL,
  CONSTRAINT fk_notifications_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_notifications_history FOREIGN KEY (price_history_id) REFERENCES price_history(id) ON DELETE SET NULL,
  INDEX idx_notifications_user_read (user_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Monitoring Activity Logs
CREATE TABLE monitoring_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NULL,
  product_id INT NOT NULL,
  retailer_id INT NULL,
  alert_id INT NULL,
  event_type ENUM(
    'TRACKING_STARTED',
    'PRICE_CHECKED',
    'PRICE_DROPPED',
    'PRICE_INCREASED',
    'ALERT_TRIGGERED',
    'ALERT_REARMED',
    'CHECK_BLOCKED',
    'ERROR'
  ) NOT NULL,
  previous_price_paise BIGINT NULL,
  current_price_paise BIGINT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  message TEXT NOT NULL,
  data_source ENUM('sample', 'verified_api') NOT NULL DEFAULT 'sample',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_logs_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_logs_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id) ON DELETE SET NULL,
  CONSTRAINT fk_logs_alert FOREIGN KEY (alert_id) REFERENCES price_alerts(id) ON DELETE SET NULL,
  INDEX idx_monitoring_logs_user_time (user_id, created_at),
  INDEX idx_monitoring_logs_product_time (product_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. User Preferences (Global fallback record)
CREATE TABLE user_preferences (
  id INT PRIMARY KEY,
  display_name VARCHAR(100) NOT NULL DEFAULT 'Local Shopper',
  notifications_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
