import { readdir, readFile, stat } from 'fs/promises';
import { join } from 'path';

async function checkSizes() {
  const recipesDir = join(process.cwd(), 'docs', 'recipes');
  const files = await readdir(recipesDir);
  const mdFiles = files.filter(f => f.endsWith('.md'));

  let total = 0;
  const sizes: Array<{ file: string; size: number }> = [];

  for (const file of mdFiles) {
    const filePath = join(recipesDir, file);
    const content = await readFile(filePath, 'utf-8');
    sizes.push({ file, size: content.length });
    total += content.length;
  }

  sizes.sort((a, b) => b.size - a.size);

  console.log(`Total recipes: ${mdFiles.length}`);
  console.log(`Average size: ${Math.round(total / mdFiles.length)} chars`);
  console.log(`\nTop 10 largest:`);
  sizes.slice(0, 10).forEach(s => {
    console.log(`  ${s.file}: ${s.size} chars`);
  });
  console.log(`\nTop 10 smallest:`);
  sizes.slice(-10).forEach(s => {
    console.log(`  ${s.file}: ${s.size} chars`);
  });
}

checkSizes().then(() => process.exit(0)).catch(console.error);
