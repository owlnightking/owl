-- CreateTable
CREATE TABLE "recruit_requirement" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "department_id" TEXT,
    "department_name" TEXT,
    "headcount" INTEGER NOT NULL DEFAULT 1,
    "requirement" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "owner_id" INTEGER,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "recruit_requirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidate" (
    "id" SERIAL NOT NULL,
    "requirement_id" INTEGER,
    "name" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "email" TEXT,
    "source" TEXT,
    "status" TEXT NOT NULL DEFAULT 'screening',
    "current_company" TEXT,
    "current_title" TEXT,
    "expected_salary" INTEGER,
    "owner_id" INTEGER,
    "user_id" INTEGER,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_round" (
    "id" SERIAL NOT NULL,
    "candidate_id" INTEGER NOT NULL,
    "round_no" INTEGER NOT NULL,
    "interviewer_id" INTEGER,
    "interviewer_name" TEXT,
    "scheduled_at" TIMESTAMP(0),
    "result" TEXT NOT NULL DEFAULT 'pending',
    "score" INTEGER,
    "comment" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "interview_round_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_offer" (
    "id" SERIAL NOT NULL,
    "candidate_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "salary" INTEGER,
    "expected_onboard_at" TIMESTAMP(0),
    "approval_no" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "job_offer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recruit_requirement_status_created_at_idx" ON "recruit_requirement"("status", "created_at");

-- CreateIndex
CREATE INDEX "candidate_status_created_at_idx" ON "candidate"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_mobile_key" ON "candidate"("mobile");

-- CreateIndex
CREATE INDEX "interview_round_candidate_id_round_no_idx" ON "interview_round"("candidate_id", "round_no");

-- CreateIndex
CREATE INDEX "job_offer_candidate_id_status_idx" ON "job_offer"("candidate_id", "status");

-- AddForeignKey
ALTER TABLE "candidate" ADD CONSTRAINT "candidate_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "recruit_requirement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_round" ADD CONSTRAINT "interview_round_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_offer" ADD CONSTRAINT "job_offer_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
