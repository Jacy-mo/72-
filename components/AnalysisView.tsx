import React from 'react';
import { ProductAnalysis } from '../types';
import { Tag, CheckCircle, Sparkles, AlertCircle } from 'lucide-react';

interface AnalysisViewProps {
  analysis: ProductAnalysis;
}

const AnalysisView: React.FC<AnalysisViewProps> = ({ analysis }) => {
  return (
    <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-white mb-1">{analysis.productName}</h2>
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            <Sparkles size={14} className="text-yellow-400" />
            <span>AI Analysis Complete</span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <Tag size={16} /> Key Selling Points
        </h3>
        <ul className="grid gap-2">
          {analysis.sellingPoints.map((point, idx) => (
            <li key={idx} className="bg-slate-700/50 p-3 rounded-lg border border-slate-600/50 flex items-start gap-3">
              <CheckCircle className="text-teal-400 shrink-0 mt-0.5" size={18} />
              <span className="text-slate-200 text-sm">{point}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
           Visual Context
        </h3>
         <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700 text-xs text-slate-400 leading-relaxed">
            <div className="flex items-center gap-2 mb-1 text-indigo-400 font-medium">
               <AlertCircle size={12} />
               AI Note
            </div>
           {analysis.visualDescription}
         </div>
      </div>
    </div>
  );
};

export default AnalysisView;