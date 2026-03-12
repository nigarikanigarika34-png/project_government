import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, CheckCircle, Calendar, FileType, Plus, Trash2, Loader2 } from 'lucide-react';
import translations from '../data/translations.json';
import { useAuth } from '../contexts/AuthContext';

interface UploadedDocument {
  id: string;
  name: string;
  documentName: string;
  date: string;
  fileName: string;
}

const PersonalDetails: React.FC = () => {
  const [lang, setLang] = useState('en');
  const [uploadedDocuments, setUploadedDocuments] = useState<UploadedDocument[]>([]);
  
  const [documentName, setDocumentName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { token, isAuthenticated } = useAuth();

  useEffect(() => {
    const handleLangChange = () => {
      setLang(localStorage.getItem('appLang') || 'en');
    };
    handleLangChange();
    window.addEventListener('languageChange', handleLangChange);
    return () => window.removeEventListener('languageChange', handleLangChange);
  }, []);

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchDocuments();
    }
  }, [isAuthenticated, token]);

  const fetchDocuments = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/documents', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const docs = await res.json();
        setUploadedDocuments(docs);
      }
    } catch (err) {
      console.error('Failed to fetch documents', err);
    }
  };

  const t = (translations as any)[lang]?.personal_details || (translations as any)['en'].personal_details;

  const suggestedCertificates = [
    { id: '1', name: 'PAN card' },
    { id: '2', name: 'Aadhaar card' },
    { id: '3', name: 'Birth certificate' },
    { id: '4', name: 'Income certificate' },
    { id: '5', name: 'Voter ID' }
  ];

  const currentDate = new Date().toISOString().split('T')[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!documentName.trim() || !selectedFile) {
      alert("Please provide both document name and a PDF file.");
      return;
    }
    
    if (!isAuthenticated || !token) {
      alert("Please login first to upload documents.");
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('document', selectedFile);
    formData.append('documentName', documentName);

    try {
      const res = await fetch('http://localhost:5000/api/documents/upload', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        const newDoc = await res.json();
        setUploadedDocuments(prev => [newDoc, ...prev]);
        setDocumentName('');
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        const errorData = await res.json();
        alert(errorData.error || "Failed to upload document");
      }
    } catch (err) {
      console.error('Upload error', err);
      alert("Failed to upload document due to network error.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAuthenticated || !token) return;

    try {
      const res = await fetch(`http://localhost:5000/api/documents/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setUploadedDocuments(uploadedDocuments.filter(doc => doc.id !== id));
      }
    } catch (err) {
      console.error('Delete error', err);
    }
  };

  return (
    <div className="pt-24 pb-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">{t.title}</h1>
        <p className="text-foreground/40">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Screen */}
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-2xl p-6 shadow-xl backdrop-blur-xl transition-colors duration-300">
            <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
              <CheckCircle className="w-5 h-5 mr-2 text-cyan-500" />
              {t.uploaded_documents}
            </h2>
            
            {uploadedDocuments.length === 0 ? (
              <div className="text-center py-8 text-foreground/20 border-2 border-dashed border-border rounded-xl">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>{t.no_documents}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {uploadedDocuments.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between p-4 bg-foreground/5 rounded-xl border border-border hover:border-cyan-500/30 transition-all group">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-cyan-500/10 rounded-lg flex items-center justify-center text-cyan-500">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{doc.name}</p>
                        <p className="text-xs text-foreground/40">{doc.date} • {doc.fileName}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => handleDelete(doc.id)}
                      className="p-2 text-foreground/40 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-2xl p-6 shadow-xl backdrop-blur-xl transition-colors duration-300">
            <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center">
              <Plus className="w-5 h-5 mr-2 text-cyan-500" />
              {t.suggested_certificates}
            </h2>
            <div className="flex flex-wrap gap-2">
              {suggestedCertificates.map(cert => (
                <span key={cert.id} className="px-3 py-1.5 bg-foreground/5 border border-border rounded-lg text-sm text-foreground/60 hover:text-foreground hover:border-cyan-500/50 cursor-pointer transition-colors">
                  {cert.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Screen */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-xl backdrop-blur-xl h-fit sticky top-24 transition-colors duration-300">
          <h2 className="text-xl font-semibold text-foreground mb-6 flex items-center">
            <Upload className="w-5 h-5 mr-2 text-cyan-500" />
            {t.upload_new_document}
          </h2>

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-foreground/60 mb-1.5 flex items-center">
                <FileType className="w-4 h-4 mr-1.5 text-foreground/30" />
                {t.select_pdf}
              </label>
              
              <div 
                className="border-2 border-dashed border-border hover:border-cyan-500/50 bg-foreground/[0.02] rounded-xl p-6 text-center cursor-pointer transition-colors group relative"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  accept="application/pdf"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                />
                
                {selectedFile ? (
                  <div className="flex flex-col items-center">
                    <div className="w-12 h-12 bg-cyan-500/20 text-cyan-500 rounded-full flex items-center justify-center mb-3">
                      <FileText className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-foreground break-all max-w-[90%]">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-foreground/40 mt-1">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="w-12 h-12 bg-foreground/5 text-foreground/30 rounded-full flex items-center justify-center mb-3 group-hover:bg-cyan-500/20 group-hover:text-cyan-500 transition-colors">
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-foreground mb-1">
                      Click to upload or drag and drop
                    </p>
                    <p className="text-xs text-foreground/40">
                      {t.file_selected}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground/60 mb-1.5">
                {t.document_name}
              </label>
              <input
                type="text"
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                placeholder="e.g. Aadhaar Card"
                className="w-full bg-foreground/[0.02] border border-border rounded-xl px-4 py-3 text-foreground placeholder-foreground/20 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground/60 mb-1.5 flex items-center">
                <Calendar className="w-4 h-4 mr-1.5 text-foreground/30" />
                {t.date}
              </label>
              <input
                type="date"
                value={currentDate}
                readOnly
                className="w-full bg-foreground/[0.02] border border-border rounded-xl px-4 py-3 text-foreground/30 cursor-not-allowed focus:outline-none"
              />
            </div>

            <button
              onClick={handleUpload}
              disabled={!documentName.trim() || !selectedFile || isUploading}
              className={`w-full py-3.5 rounded-xl font-medium flex items-center justify-center transition-all mt-6 ${
                !documentName.trim() || !selectedFile || isUploading
                  ? 'bg-foreground/5 text-foreground/20 cursor-not-allowed border border-border'
                  : 'bg-cyan-500 hover:bg-cyan-400 text-white shadow-[0_0_20px_rgba(6,182,212,0.3)]'
              }`}
            >
              {isUploading ? (
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              ) : (
                <Upload className="w-5 h-5 mr-2" />
              )}
              {isUploading ? "Uploading..." : t.upload_button}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PersonalDetails;
