-- CreateTable
CREATE TABLE `roles` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(32) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,

    UNIQUE INDEX `name`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `password` VARCHAR(128) NOT NULL,
    `last_login` DATETIME(6) NULL,
    `is_superuser` BOOLEAN NOT NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(150) NOT NULL,
    `first_name` VARCHAR(150) NOT NULL,
    `last_name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `is_staff` BOOLEAN NOT NULL,
    `is_active` BOOLEAN NOT NULL,
    `date_joined` DATETIME(6) NOT NULL,
    `role_id` BIGINT NOT NULL,

    UNIQUE INDEX `username`(`username`),
    INDEX `users_role_id_1900a745_fk_roles_id`(`role_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customers` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(30) NOT NULL,
    `address` LONGTEXT NOT NULL,
    `note` LONGTEXT NOT NULL,
    `is_active` BOOLEAN NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `phone2` VARCHAR(30) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `township` VARCHAR(100) NOT NULL,

    INDEX `customers_phone2_dc3e410c`(`phone2`),
    INDEX `customers_phone_efc18b6d`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shops` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(30) NOT NULL,
    `address` LONGTEXT NOT NULL,
    `note` LONGTEXT NOT NULL,
    `is_active` BOOLEAN NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,

    INDEX `shops_phone_b784f0b1`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `products` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(200) NOT NULL,
    `sku` VARCHAR(100) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `price` DECIMAL(12, 2) NOT NULL,
    `is_active` BOOLEAN NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,

    UNIQUE INDEX `sku`(`sku`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_number` VARCHAR(30) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `subtotal` DECIMAL(14, 2) NOT NULL,
    `discount_amount` DECIMAL(14, 2) NOT NULL,
    `delivery_fee` DECIMAL(14, 2) NOT NULL,
    `total_amount` DECIMAL(14, 2) NOT NULL,
    `note` LONGTEXT NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `customer_id` BIGINT NOT NULL,
    `shop_id` BIGINT NULL,
    `pickup_date` DATE NULL,
    `payment_type` VARCHAR(20) NOT NULL,
    `fulfillment_channel` VARCHAR(20) NOT NULL,
    `original_amount` DECIMAL(14, 2) NOT NULL,
    `other_receivable` DECIMAL(14, 2) NOT NULL,
    `other_payable` DECIMAL(14, 2) NOT NULL,
    `cash_receive` DECIMAL(14, 2) NOT NULL,
    `cash_received_from_royal` DECIMAL(14, 2) NOT NULL,
    `royal_amount` DECIMAL(14, 2) NOT NULL,
    `royal_receive_date` DATE NULL,
    `royal_payment_status` VARCHAR(30) NOT NULL,
    `royal_receive_amount` DECIMAL(14, 2) NOT NULL,
    `cash_paid_at` DATE NULL,
    `cash_paid_amount` DECIMAL(14, 2) NOT NULL,
    `parcel_photo` VARCHAR(100) NULL,
    `delivery_date` DATE NULL,

    UNIQUE INDEX `order_number`(`order_number`),
    INDEX `order_status_date_idx`(`status`, `created_at`),
    INDEX `orders_customer_id_b7016332_fk_customers_id`(`customer_id`),
    INDEX `orders_fulfillment_channel_0435897e`(`fulfillment_channel`),
    INDEX `orders_payment_type_a9e42902`(`payment_type`),
    INDEX `orders_shop_id_6c078d53_fk_shops_id`(`shop_id`),
    INDEX `orders_status_17b834eb`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_items` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `product_name` VARCHAR(200) NOT NULL,
    `quantity` DECIMAL(12, 2) NOT NULL,
    `unit_price` DECIMAL(14, 2) NOT NULL,
    `subtotal` DECIMAL(14, 2) NOT NULL,
    `order_id` BIGINT NOT NULL,
    `product_id` BIGINT NOT NULL,

    INDEX `order_items_order_id_412ad78b_fk_orders_id`(`order_id`),
    INDEX `order_items_product_id_dd557d5a_fk_products_id`(`product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `amount` DECIMAL(14, 2) NOT NULL,
    `method` VARCHAR(20) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `reference_number` VARCHAR(100) NOT NULL,
    `note` LONGTEXT NOT NULL,
    `paid_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `order_id` BIGINT NOT NULL,

    INDEX `payment_order_status_idx`(`order_id`, `status`),
    INDEX `payments_status_760e149d`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `deliveries` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `provider` VARCHAR(20) NOT NULL,
    `tracking_number` VARCHAR(100) NOT NULL,
    `rider_name` VARCHAR(150) NOT NULL,
    `rider_phone` VARCHAR(30) NOT NULL,
    `provider_charge` DECIMAL(14, 2) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `note` LONGTEXT NOT NULL,
    `assigned_at` DATETIME(6) NULL,
    `delivered_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `order_id` BIGINT NOT NULL,

    UNIQUE INDEX `order_id`(`order_id`),
    INDEX `deliveries_status_5315050f`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `delivery_payments` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `amount` DECIMAL(14, 2) NOT NULL,
    `method` VARCHAR(20) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `reference_number` VARCHAR(100) NOT NULL,
    `note` LONGTEXT NOT NULL,
    `paid_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `delivery_id` BIGINT NOT NULL,

    INDEX `delivery_payments_delivery_id_e68cc7cc_fk_deliveries_id`(`delivery_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_requests` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `reason` LONGTEXT NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `order_id` BIGINT NOT NULL,

    INDEX `return_order_status_idx`(`order_id`, `status`),
    INDEX `return_requests_status_e3b84f6e`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_items` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `quantity` DECIMAL(12, 2) NOT NULL,
    `order_item_id` BIGINT NOT NULL,
    `return_request_id` BIGINT NOT NULL,

    INDEX `return_items_order_item_id_7e1f55e4_fk_order_items_id`(`order_item_id`),
    UNIQUE INDEX `uniq_return_request_order_item`(`return_request_id`, `order_item_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refunds` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `amount` DECIMAL(14, 2) NOT NULL,
    `method` VARCHAR(20) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `reference_number` VARCHAR(100) NOT NULL,
    `note` LONGTEXT NOT NULL,
    `refunded_at` DATETIME(6) NULL,
    `created_at` DATETIME(6) NOT NULL,
    `return_request_id` BIGINT NOT NULL,

    INDEX `refunds_return_request_id_d60c6f4f_fk_return_requests_id`(`return_request_id`),
    INDEX `refunds_status_c2154b17`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_1900a745_fk_roles_id` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_customer_id_b7016332_fk_customers_id` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_shop_id_6c078d53_fk_shops_id` FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_412ad78b_fk_orders_id` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_product_id_dd557d5a_fk_products_id` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_order_id_6086ad70_fk_orders_id` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `deliveries` ADD CONSTRAINT `deliveries_order_id_26490c59_fk_orders_id` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `delivery_payments` ADD CONSTRAINT `delivery_payments_delivery_id_e68cc7cc_fk_deliveries_id` FOREIGN KEY (`delivery_id`) REFERENCES `deliveries`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `return_requests` ADD CONSTRAINT `return_requests_order_id_627407af_fk_orders_id` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `return_items` ADD CONSTRAINT `return_items_order_item_id_7e1f55e4_fk_order_items_id` FOREIGN KEY (`order_item_id`) REFERENCES `order_items`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `return_items` ADD CONSTRAINT `return_items_return_request_id_e3b27dd1_fk_return_requests_id` FOREIGN KEY (`return_request_id`) REFERENCES `return_requests`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_return_request_id_d60c6f4f_fk_return_requests_id` FOREIGN KEY (`return_request_id`) REFERENCES `return_requests`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
