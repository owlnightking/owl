import { Module } from "@nestjs/common";
import { FinanceAccountController } from "./presentation/account.controller";
import { FinanceVoucherController } from "./presentation/voucher.controller";
import { FinanceLedgerController } from "./presentation/ledger.controller";
import { CashierController } from "./presentation/cashier.controller";
import { ExpenseController } from "./presentation/expense.controller";
import { AccountService } from "./application/account.service";
import { VoucherService } from "./application/voucher.service";
import { LedgerService } from "./application/ledger.service";
import { CashierService } from "./application/cashier.service";
import { ExpenseService } from "./application/expense.service";
import { PayrollService, PeriodCloseService } from "./application/payroll.service";
import { PrismaAccountingRepository } from "./infrastructure/prisma-accounting.repository";
import { PrismaCashierRepository } from "./infrastructure/prisma-cashier.repository";
import { PrismaExpenseRepository } from "./infrastructure/prisma-expense.repository";
import { PrismaPayrollRepository } from "./infrastructure/prisma-payroll.repository";
import { ACCOUNTING_REPOSITORY, ACCOUNT_SERVICE, LEDGER_SERVICE, VOUCHER_SERVICE } from "./domain/accounting.ports";
import { CASHIER_REPOSITORY, CASHIER_SERVICE } from "./domain/cashier.ports";
import { EXPENSE_REPOSITORY, EXPENSE_SERVICE } from "./domain/expense.ports";
import { PAYROLL_REPOSITORY, PAYROLL_SERVICE, PERIOD_CLOSE_SERVICE } from "./domain/payroll.ports";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [AuthModule],
  controllers: [
    FinanceAccountController,
    FinanceVoucherController,
    FinanceLedgerController,
    CashierController,
    ExpenseController,
  ],
  providers: [
    { provide: ACCOUNTING_REPOSITORY, useClass: PrismaAccountingRepository },
    { provide: ACCOUNT_SERVICE, useClass: AccountService },
    { provide: VOUCHER_SERVICE, useClass: VoucherService },
    { provide: LEDGER_SERVICE, useClass: LedgerService },
    { provide: CASHIER_REPOSITORY, useClass: PrismaCashierRepository },
    { provide: CASHIER_SERVICE, useClass: CashierService },
    { provide: EXPENSE_REPOSITORY, useClass: PrismaExpenseRepository },
    { provide: EXPENSE_SERVICE, useClass: ExpenseService },
    { provide: PAYROLL_REPOSITORY, useClass: PrismaPayrollRepository },
    { provide: PAYROLL_SERVICE, useClass: PayrollService },
    { provide: PERIOD_CLOSE_SERVICE, useClass: PeriodCloseService },
  ],
})
export class FinanceModule {}
