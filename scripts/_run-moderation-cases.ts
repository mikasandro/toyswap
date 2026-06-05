import { moderateListingContent } from "../src/lib/moderation";
import { readFileSync } from "fs";

interface TestCase {
  name: string;
  input: { title: string; description: string; imageUrls: string[] };
  expectApproved: boolean;
}

async function main() {
  const casesPath = process.env.MODERATION_CASES_FILE;
  const raw = casesPath ? readFileSync(casesPath, "utf8") : "[]";
  const cases = JSON.parse(raw) as TestCase[];
  const results: Array<{
    name: string;
    ok: boolean;
    approved: boolean;
    flags: string[];
    error?: string;
  }> = [];

  for (const testCase of cases) {
    try {
      const result = await moderateListingContent(testCase.input);
      results.push({
        name: testCase.name,
        ok: result.approved === testCase.expectApproved,
        approved: result.approved,
        flags: result.flags,
      });
    } catch (error) {
      results.push({
        name: testCase.name,
        ok: false,
        approved: false,
        flags: [],
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  process.stdout.write(JSON.stringify(results));
}

main();
