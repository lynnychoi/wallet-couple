/**
 * POST /api/categories/operations - 카테고리 작업 (병합/분할/순서변경)
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  mergeCategories,
  splitCategory,
  updateCategoryDisplayOrders,
  migrateTransactions,
} from '@/lib/services/categories.service';
import type { Owner } from '@/types';

interface MergeRequest {
  operation: 'merge';
  sourceIds: string[];
  targetCategoryName: string;
  owner?: Owner;
}

interface SplitRequest {
  operation: 'split';
  sourceId: string;
  newCategories: {
    name: string;
    description?: string;
    chart_color: string;
    badge_class: string;
    classification_type?: 'ai' | 'manual';
  }[];
}

interface ReorderRequest {
  operation: 'reorder';
  orders: { id: string; display_order: number }[];
}

interface MigrateRequest {
  operation: 'migrate';
  fromCategory: string;
  toCategory: string;
  owner?: Owner;
}

type OperationRequest = MergeRequest | SplitRequest | ReorderRequest | MigrateRequest;

/**
 * POST /api/categories/operations
 * 바디: MergeRequest | SplitRequest | ReorderRequest | MigrateRequest
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json() as OperationRequest;

    if (!body.operation) {
      return NextResponse.json(
        { success: false, error: 'operation 필드가 필요합니다.' },
        { status: 400 }
      );
    }

    switch (body.operation) {
      case 'merge': {
        const { sourceIds, targetCategoryName, owner } = body;

        if (!sourceIds || sourceIds.length === 0) {
          return NextResponse.json(
            { success: false, error: 'sourceIds가 필요합니다.' },
            { status: 400 }
          );
        }

        if (!targetCategoryName) {
          return NextResponse.json(
            { success: false, error: 'targetCategoryName이 필요합니다.' },
            { status: 400 }
          );
        }

        const result = await mergeCategories(sourceIds, targetCategoryName, owner);

        if (!result.success) {
          return NextResponse.json(
            { success: false, error: result.error },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          data: result.data,
        });
      }

      case 'split': {
        const { sourceId, newCategories } = body;

        if (!sourceId) {
          return NextResponse.json(
            { success: false, error: 'sourceId가 필요합니다.' },
            { status: 400 }
          );
        }

        if (!newCategories || newCategories.length === 0) {
          return NextResponse.json(
            { success: false, error: 'newCategories가 필요합니다.' },
            { status: 400 }
          );
        }

        const result = await splitCategory(sourceId, newCategories.map(cat => ({
          name: cat.name,
          description: cat.description,
          transaction_type: 'expense', // will be overridden from source
          chart_color: cat.chart_color,
          badge_class: cat.badge_class,
          classification_type: cat.classification_type,
        })));

        if (!result.success) {
          return NextResponse.json(
            { success: false, error: result.error },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          data: result.data,
        });
      }

      case 'reorder': {
        const { orders } = body;

        if (!orders || orders.length === 0) {
          return NextResponse.json(
            { success: false, error: 'orders가 필요합니다.' },
            { status: 400 }
          );
        }

        const result = await updateCategoryDisplayOrders(orders);

        if (!result.success) {
          return NextResponse.json(
            { success: false, error: result.error },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          data: { updated: true },
        });
      }

      case 'migrate': {
        const { fromCategory, toCategory, owner } = body;

        if (!fromCategory) {
          return NextResponse.json(
            { success: false, error: 'fromCategory가 필요합니다.' },
            { status: 400 }
          );
        }

        if (!toCategory) {
          return NextResponse.json(
            { success: false, error: 'toCategory가 필요합니다.' },
            { status: 400 }
          );
        }

        const result = await migrateTransactions(fromCategory, toCategory, owner);

        if (!result.success) {
          return NextResponse.json(
            { success: false, error: result.error },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          data: { migratedCount: result.data },
        });
      }

      default:
        return NextResponse.json(
          { success: false, error: `지원하지 않는 operation: ${(body as OperationRequest).operation}` },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('POST /api/categories/operations error:', error);
    return NextResponse.json(
      { success: false, error: `서버 오류: ${String(error)}` },
      { status: 500 }
    );
  }
}
