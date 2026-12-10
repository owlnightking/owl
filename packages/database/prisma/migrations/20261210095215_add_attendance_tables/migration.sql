-- CreateTable
CREATE TABLE "work_calendar" (
    "id" SERIAL NOT NULL,
    "date" TIMESTAMP(0) NOT NULL,
    "is_workday" BOOLEAN NOT NULL DEFAULT true,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "work_calendar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_type" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "paid" BOOLEAN NOT NULL DEFAULT true,
    "annual_quota" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "leave_type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_quota" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "leave_type_id" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "total_days" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "leave_quota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_request" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "leave_type_id" INTEGER,
    "start_at" TIMESTAMP(0) NOT NULL,
    "end_at" TIMESTAMP(0) NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "approver_id" INTEGER,
    "approved_at" TIMESTAMP(0),
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "attendance_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_attendance" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "work_days" INTEGER NOT NULL,
    "leave_days" DOUBLE PRECISION NOT NULL,
    "overtime_hours" DOUBLE PRECISION NOT NULL,
    "trip_days" DOUBLE PRECISION NOT NULL,
    "absent_days" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "confirmed_by" INTEGER,
    "confirmed_at" TIMESTAMP(0),
    "locked_by" INTEGER,
    "locked_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "monthly_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "work_calendar_date_key" ON "work_calendar"("date");

-- CreateIndex
CREATE UNIQUE INDEX "leave_type_name_key" ON "leave_type"("name");

-- CreateIndex
CREATE UNIQUE INDEX "leave_quota_user_id_leave_type_id_year_key" ON "leave_quota"("user_id", "leave_type_id", "year");

-- CreateIndex
CREATE INDEX "attendance_request_user_id_start_at_idx" ON "attendance_request"("user_id", "start_at");

-- CreateIndex
CREATE INDEX "attendance_request_status_start_at_idx" ON "attendance_request"("status", "start_at");

-- CreateIndex
CREATE INDEX "monthly_attendance_year_month_status_idx" ON "monthly_attendance"("year", "month", "status");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_attendance_user_id_year_month_key" ON "monthly_attendance"("user_id", "year", "month");

-- AddForeignKey
ALTER TABLE "leave_quota" ADD CONSTRAINT "leave_quota_leave_type_id_fkey" FOREIGN KEY ("leave_type_id") REFERENCES "leave_type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_request" ADD CONSTRAINT "attendance_request_leave_type_id_fkey" FOREIGN KEY ("leave_type_id") REFERENCES "leave_type"("id") ON DELETE SET NULL ON UPDATE CASCADE;
