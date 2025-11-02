import { db } from '@/lib/db';
import { evaluations } from '@/lib/db/schema/monitoring';
import { readFileSync } from 'fs';
import { join } from 'path';

interface RagEvalResults {
  summary: {
    avg_precision: number;
    avg_recall: number;
    avg_f1: number;
    passed: number;
    failed: number;
  };
  metadata: {
    total_tests: number;
  };
}

interface PromptEvalResults {
  summary: {
    correctness_rate: number;
    relevance_rate: number;
    no_hallucination_rate: number;
    passed: number;
    failed: number;
  };
  metadata: {
    total_tests: number;
  };
}

interface ApplicationEvalResults {
  summary: {
    pass_rate: number;
    passed: number;
    failed: number;
    avg_satisfaction: number;
    avg_quality_scores: {
      completeness: number;
      accuracy: number;
      helpfulness: number;
      coherence: number;
    };
  };
  metadata: {
    total_tests: number;
  };
}

async function saveEvaluationsToDb() {
  console.log('Loading evaluation results...\n');

  const ragResultsPath = join(process.cwd(), 'scripts', 'evaluations', 'results', 'rag_evaluation_results.json');
  const promptResultsPath = join(process.cwd(), 'scripts', 'evaluations', 'results', 'prompt_evaluation_results.json');
  const appResultsPath = join(process.cwd(), 'scripts', 'evaluations', 'results', 'application_evaluation_results.json');

  const ragResults: RagEvalResults = JSON.parse(readFileSync(ragResultsPath, 'utf-8'));
  const promptResults: PromptEvalResults = JSON.parse(readFileSync(promptResultsPath, 'utf-8'));
  const appResults: ApplicationEvalResults = JSON.parse(readFileSync(appResultsPath, 'utf-8'));

  console.log('RAG Evaluation Results:');
  console.log(`  Total: ${ragResults.metadata.total_tests}`);
  console.log(`  Passed: ${ragResults.summary.passed}`);
  console.log(`  Failed: ${ragResults.summary.failed}`);
  console.log(`  Pass Rate: ${(ragResults.summary.passed / ragResults.metadata.total_tests * 100).toFixed(1)}%`);
  console.log(`  Precision: ${(ragResults.summary.avg_precision * 100).toFixed(1)}%`);
  console.log(`  Recall: ${(ragResults.summary.avg_recall * 100).toFixed(1)}%`);
  console.log(`  F1: ${(ragResults.summary.avg_f1 * 100).toFixed(1)}%\n`);

  console.log('Prompt Evaluation Results:');
  console.log(`  Total: ${promptResults.metadata.total_tests}`);
  console.log(`  Passed: ${promptResults.summary.passed}`);
  console.log(`  Failed: ${promptResults.summary.failed}`);
  console.log(`  Pass Rate: ${(promptResults.summary.passed / promptResults.metadata.total_tests * 100).toFixed(1)}%`);
  console.log(`  Correctness: ${(promptResults.summary.correctness_rate * 100).toFixed(1)}%`);
  console.log(`  Relevance: ${(promptResults.summary.relevance_rate * 100).toFixed(1)}%`);
  console.log(`  No Hallucination: ${(promptResults.summary.no_hallucination_rate * 100).toFixed(1)}%\n`);

  console.log('Application Evaluation Results:');
  console.log(`  Total: ${appResults.metadata.total_tests}`);
  console.log(`  Passed: ${appResults.summary.passed}`);
  console.log(`  Failed: ${appResults.summary.failed}`);
  console.log(`  Pass Rate: ${(appResults.summary.pass_rate * 100).toFixed(1)}%`);
  console.log(`  Avg Satisfaction: ${appResults.summary.avg_satisfaction.toFixed(1)}%`);
  console.log(`  Completeness: ${appResults.summary.avg_quality_scores.completeness.toFixed(1)}/5.0`);
  console.log(`  Accuracy: ${appResults.summary.avg_quality_scores.accuracy.toFixed(1)}/5.0`);
  console.log(`  Helpfulness: ${appResults.summary.avg_quality_scores.helpfulness.toFixed(1)}/5.0`);
  console.log(`  Coherence: ${appResults.summary.avg_quality_scores.coherence.toFixed(1)}/5.0\n`);

  console.log('Saving to database...\n');

  const ragRecord = await db.insert(evaluations).values({
    type: 'rag',
    totalTests: ragResults.metadata.total_tests,
    passed: ragResults.summary.passed,
    failed: ragResults.summary.failed,
    precision: ragResults.summary.avg_precision.toString(),
    recall: ragResults.summary.avg_recall.toString(),
    f1Score: ragResults.summary.avg_f1.toString(),
    resultsJson: JSON.stringify(ragResults),
  }).returning();

  console.log(`[OK] RAG evaluation saved (ID: ${ragRecord[0].id})`);

  const promptRecord = await db.insert(evaluations).values({
    type: 'prompt',
    totalTests: promptResults.metadata.total_tests,
    passed: promptResults.summary.passed,
    failed: promptResults.summary.failed,
    precision: promptResults.summary.correctness_rate.toString(),
    recall: promptResults.summary.relevance_rate.toString(),
    f1Score: promptResults.summary.no_hallucination_rate.toString(),
    resultsJson: JSON.stringify(promptResults),
  }).returning();

  console.log(`[OK] Prompt evaluation saved (ID: ${promptRecord[0].id})`);

  const appRecord = await db.insert(evaluations).values({
    type: 'application',
    totalTests: appResults.metadata.total_tests,
    passed: appResults.summary.passed,
    failed: appResults.summary.failed,
    precision: (appResults.summary.avg_quality_scores.completeness / 5.0).toString(),
    recall: (appResults.summary.avg_quality_scores.accuracy / 5.0).toString(),
    f1Score: (appResults.summary.avg_satisfaction / 100.0).toString(),
    resultsJson: JSON.stringify(appResults),
  }).returning();

  console.log(`[OK] Application evaluation saved (ID: ${appRecord[0].id})`);

  console.log('\n[SUCCESS] All evaluations saved to database!');
  console.log('View results at: http://localhost:3001/monitoring');
}

saveEvaluationsToDb()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('[ERROR]', error);
    process.exit(1);
  });
