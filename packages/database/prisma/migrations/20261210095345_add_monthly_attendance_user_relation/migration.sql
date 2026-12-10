-- AddForeignKey
ALTER TABLE "monthly_attendance" ADD CONSTRAINT "monthly_attendance_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
