-- DropForeignKey
ALTER TABLE `fitment` DROP FOREIGN KEY `fitment_vehicleId_fkey`;

-- DropForeignKey
ALTER TABLE `part_number` DROP FOREIGN KEY `part_number_partId_fkey`;

-- DropIndex
DROP INDEX `part_number_partId_fkey` ON `part_number`;

-- AddForeignKey
ALTER TABLE `fitment` ADD CONSTRAINT `fitment_vehicleId_fkey` FOREIGN KEY (`vehicleId`) REFERENCES `vehicle`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `part_number` ADD CONSTRAINT `part_number_partId_fkey` FOREIGN KEY (`partId`) REFERENCES `part`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
