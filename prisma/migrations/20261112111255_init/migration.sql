-- CreateTable
CREATE TABLE `vehicle` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `make` VARCHAR(191) NOT NULL,
    `makeSlug` VARCHAR(191) NOT NULL,
    `model` VARCHAR(191) NOT NULL,
    `modelSlug` VARCHAR(191) NOT NULL,
    `generation` VARCHAR(191) NOT NULL,
    `yearFrom` INTEGER NOT NULL,
    `yearTo` INTEGER NULL,
    `engine` VARCHAR(191) NOT NULL,

    INDEX `vehicle_makeSlug_modelSlug_idx`(`makeSlug`, `modelSlug`),
    UNIQUE INDEX `vehicle_makeSlug_modelSlug_generation_engine_key`(`makeSlug`, `modelSlug`, `generation`, `engine`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `part` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(191) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `brand` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `price` DECIMAL(10, 2) NULL,
    `categoryId` INTEGER NOT NULL,
    `specs` JSON NULL,

    UNIQUE INDEX `part_slug_key`(`slug`),
    FULLTEXT INDEX `part_name_description_idx`(`name`, `description`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fitment` (
    `partId` INTEGER NOT NULL,
    `vehicleId` INTEGER NOT NULL,

    INDEX `fitment_vehicleId_partId_idx`(`vehicleId`, `partId`),
    PRIMARY KEY (`partId`, `vehicleId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `part_number` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `number` VARCHAR(191) NOT NULL,
    `numberNormalized` VARCHAR(191) NOT NULL,
    `partId` INTEGER NOT NULL,

    INDEX `part_number_numberNormalized_idx`(`numberNormalized`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `category_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `part` ADD CONSTRAINT `part_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fitment` ADD CONSTRAINT `fitment_partId_fkey` FOREIGN KEY (`partId`) REFERENCES `part`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fitment` ADD CONSTRAINT `fitment_vehicleId_fkey` FOREIGN KEY (`vehicleId`) REFERENCES `vehicle`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `part_number` ADD CONSTRAINT `part_number_partId_fkey` FOREIGN KEY (`partId`) REFERENCES `part`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
