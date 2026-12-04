-- DropForeignKey
ALTER TABLE `fitment` DROP FOREIGN KEY `fitment_partId_fkey`;

-- DropForeignKey
ALTER TABLE `fitment` DROP FOREIGN KEY `fitment_vehicleId_fkey`;

-- AddForeignKey
ALTER TABLE `fitment` ADD CONSTRAINT `fitment_partId_fkey` FOREIGN KEY (`partId`) REFERENCES `part`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fitment` ADD CONSTRAINT `fitment_vehicleId_fkey` FOREIGN KEY (`vehicleId`) REFERENCES `vehicle`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
