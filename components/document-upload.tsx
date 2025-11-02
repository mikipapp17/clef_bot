'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

export function DocumentUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{
    filename: string;
    chunks_created: number;
  } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const extension = selectedFile.name.split('.').pop()?.toLowerCase();
      if (extension !== 'md' && extension !== 'txt') {
        toast.error('Invalid file type. Only .md and .txt files are supported');
        return;
      }
      setFile(selectedFile);
      setUploadResult(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error('Please select a file first');
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/documents/upload-file', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        toast.success(data.message);
        setUploadResult({
          filename: data.filename,
          chunks_created: data.chunks_created,
        });
        setFile(null);
      } else {
        toast.error(data.message || 'Upload failed');
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('An error occurred during upload');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="file-upload">Select Document File (.md or .txt)</Label>
          <Input
            id="file-upload"
            type="file"
            accept=".md,.txt"
            onChange={handleFileChange}
            disabled={isUploading}
          />
          {file && (
            <p className="text-sm text-muted-foreground">
              Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
            </p>
          )}
        </div>

        <Button
          onClick={handleUpload}
          disabled={!file || isUploading}
          className="w-full"
        >
          {isUploading ? 'Uploading...' : 'Upload Document'}
        </Button>

        {uploadResult && (
          <div className="mt-4 p-4 border rounded-md bg-green-50 dark:bg-green-950">
            <h3 className="font-semibold text-green-900 dark:text-green-100">
              Upload Successful!
            </h3>
            <p className="text-sm text-green-700 dark:text-green-300">
              File: {uploadResult.filename}
            </p>
            <p className="text-sm text-green-700 dark:text-green-300">
              Chunks created: {uploadResult.chunks_created}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
