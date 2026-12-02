"use server";
/**
 * @fileOverview A Genkit flow for predicting expenses for new logistics journeys.
 *
 * - predictJourneyExpenses - A function that handles the expense prediction process.
 * - PredictJourneyExpensesInput - The input type for the predictJourneyExpenses function.
 * - PredictJourneyExpensesOutput - The return type for the predictJourneyExpenses function.
 */

import { estimate } from "@/ai/gemini";
import { z } from "zod";

const PredictJourneyExpensesInputSchema = z.object({
  journeyType: z
    .string()
    .describe(
      'The type of the new journey, e.g., "mudanza local", "transporte interurbano".',
    ),
  routeDescription: z
    .string()
    .describe(
      'A description of the route for the new journey, e.g., "Bogotá - Cali", "recorrido urbano Chapinero".',
    ),
  distanceKm: z
    .number()
    .positive()
    .describe("Estimated distance of the journey in kilometers."),
  expectedDurationDays: z
    .number()
    .int()
    .positive()
    .describe("Estimated duration of the journey in days."),
  cargoWeightKg: z
    .number()
    .positive()
    .describe("Estimated cargo weight in kilograms."),
  vehicleType: z
    .string()
    .describe(
      'Type of vehicle to be used, e.g., "Camión pequeño", "Furgoneta grande".',
    ),
  historicalContext: z
    .string()
    .optional()
    .describe(
      "Summarized historical financial data from similar completed trips to inform predictions.",
    )
    .default("No specific historical data provided."),
});
export type PredictJourneyExpensesInput = z.infer<
  typeof PredictJourneyExpensesInputSchema
>;

const PredictJourneyExpensesOutputSchema = z.object({
  totalPredictedExpenses: z
    .number()
    .describe("The total predicted expenses for the journey."),
  expenseBreakdown: z
    .array(
      z.object({
        category: z
          .string()
          .describe(
            'Category of the expense (e.g., "Combustible", "Peajes", "Alimentación", "Mantenimiento", "Extras", "Viáticos").',
          ),
        amount: z
          .number()
          .describe("Predicted amount for this expense category."),
      }),
    )
    .describe("Detailed breakdown of predicted expenses by category."),
  confidenceLevel: z
    .enum(["High", "Medium", "Low"])
    .describe("Confidence level of the expense prediction."),
  notes: z
    .string()
    .optional()
    .describe(
      "Any additional notes, assumptions, or reasoning behind the prediction.",
    ),
});
export type PredictJourneyExpensesOutput = z.infer<
  typeof PredictJourneyExpensesOutputSchema
>;

export async function predictJourneyExpenses(
  input: PredictJourneyExpensesInput,
): Promise<PredictJourneyExpensesOutput> {
  return PredictJourneyExpensesOutputSchema.parse(
    await estimate(
      "totalPredictedExpenses:number,expenseBreakdown:[{category:string,amount:number}],confidenceLevel:High|Medium|Low,notes:string",
      PredictJourneyExpensesInputSchema.parse(input),
    ),
  );
}
