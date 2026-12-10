-- AlterTable
ALTER TABLE "announcement" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "bank_account" TEXT,
ADD COLUMN     "bank_name" TEXT,
ADD COLUMN     "certificates" JSONB,
ADD COLUMN     "contract_end_at" TIMESTAMP(0),
ADD COLUMN     "contract_no" TEXT,
ADD COLUMN     "contract_start_at" TIMESTAMP(0),
ADD COLUMN     "contract_type" TEXT,
ADD COLUMN     "education" TEXT,
ADD COLUMN     "emergency_contact_name" TEXT,
ADD COLUMN     "emergency_contact_phone" TEXT,
ADD COLUMN     "emergency_contact_relation" TEXT,
ADD COLUMN     "housing_fund_no" TEXT,
ADD COLUMN     "id_card" TEXT,
ADD COLUMN     "major" TEXT,
ADD COLUMN     "school" TEXT,
ADD COLUMN     "social_insurance_no" TEXT,
ADD COLUMN     "work_experiences" JSONB;
