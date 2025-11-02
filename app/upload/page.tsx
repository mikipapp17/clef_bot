import Link from 'next/link';
import { DocumentUpload } from '@/components/document-upload';
import { Button } from '@/components/ui/button';

export default function UploadPage() {
  return (
    <div className="container max-w-2xl mx-auto py-8 px-4">
      <div className="mb-6">
        <Link href="/">
          <Button variant="outline">← Back to Chat</Button>
        </Link>
      </div>

      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Upload Documents</h1>
          <p className="text-muted-foreground mt-2">
            Add new documents to the knowledge base by uploading markdown (.md) or text (.txt) files.
          </p>
        </div>

        <DocumentUpload />

        <div className="mt-8 p-4 border rounded-md bg-muted/50">
          <h2 className="font-semibold mb-2">File Format Guidelines:</h2>
          <ul className="text-sm space-y-1 text-muted-foreground">
            <li>• Use markdown format with sections (## Section Title)</li>
            <li>• Include a document title as the first line (# Document Name)</li>
            <li>• Keep content well-organized with clear headings</li>
            <li>• Supported file types: .md, .txt</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
