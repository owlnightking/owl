import { Controller, Get, Inject, Param, ParseIntPipe, Post, Query, UseGuards } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";
import { GRADES, GRADE_TRACKS, gradeExpCap, gradeTrack } from "@owl/shared";
import { GRADE_SERVICE, type MyGradeItem } from "../domain/grade.ports";
import { GradeService } from "../application/grade.service";
import { ok, page } from "../../../common/response/api-response";
import { JwtAuthGuard, PermissionGuard, RequirePermission, CurrentUser, type AuthPrincipal } from "../../auth/index";
import { EmployeePageVo, GradeOptionVo, GrantExpVo, MyGradeVo } from "./talent.vo";

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;

class ListEmployeesQueryDto {
  @ApiPropertyOptional({ description: "姓名或工号关键字", example: "张三" })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ description: "职级筛选", example: "G2" })
  @IsOptional()
  @IsString()
  grade?: string;

  @ApiPropertyOptional({ description: "页码", example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = DEFAULT_PAGE;

  @ApiPropertyOptional({ description: "每页条数", example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = DEFAULT_PAGE_SIZE;
}

@ApiTags("人才中心")
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller("talent")
export class TalentController {
  constructor(@Inject(GRADE_SERVICE) private readonly service: GradeService) {}

  @Get("my-grade")
  @ApiOperation({ summary: "我的职级与经验（移动端会员卡数据源）" })
  @ApiOkResponse({ description: "我的职级与经验", type: MyGradeVo })
  async myGrade(@CurrentUser() user: AuthPrincipal) {
    return ok(this.toMyGradeResponse(await this.service.getMyGrade(user.userId)));
  }

  @Get("grades")
  @ApiOperation({ summary: "职级字典（含经验上限与所属线路）" })
  @ApiOkResponse({ description: "职级字典", type: [GradeOptionVo] })
  async grades() {
    return ok(
      GRADES.map((grade) => ({
        grade,
        expCap: gradeExpCap(grade),
        track: gradeTrack(grade) ?? GRADE_TRACKS.G,
      }))
    );
  }

  @Get("employees")
  @RequirePermission("talent:employee:read")
  @ApiOperation({ summary: "员工档案分页列表" })
  @ApiOkResponse({ description: "员工档案分页列表", type: EmployeePageVo })
  async employees(@Query() query: ListEmployeesQueryDto) {
    const { items, total } = await this.service.listEmployees(query);
    return page(items, query.page, query.pageSize, total);
  }

  @Post("employees/:id/grant-exp")
  @RequirePermission("talent:employee:grant")
  @ApiOperation({ summary: "发放本年度经验（按职级上限 30%，同年不可重复）" })
  @ApiParam({ name: "id", description: "用户 id", example: 7 })
  @ApiCreatedResponse({ description: "发放成功", type: GrantExpVo })
  async grantExp(@Param("id", ParseIntPipe) id: number, @CurrentUser() user: AuthPrincipal) {
    const amount = await this.service.grantExp(id, user.userId);
    return ok({ amount, year: new Date().getFullYear() });
  }

  private toMyGradeResponse(item: MyGradeItem) {
    return {
      ...item,
      activeApplication: item.activeApplication
        ? { ...item.activeApplication, createdAt: item.activeApplication.createdAt.toISOString() }
        : null,
    };
  }
}
