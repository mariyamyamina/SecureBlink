import { motion } from 'framer-motion';
import { Check, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SecurityStepProps {
  step: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  status: 'pending' | 'active' | 'completed' | 'failed';
  isLast?: boolean;
}

const SecurityStep = ({
  step,
  title,
  description,
  icon,
  status,
  isLast = false
}: SecurityStepProps) => {
  const getStatusIcon = () => {
    switch (status) {
      case 'completed':
        return <Check className="w-4 h-4 text-success" />;
      case 'active':
        return <Loader2 className="w-4 h-4 text-primary animate-spin" />;
      case 'failed':
        return <X className="w-4 h-4 text-destructive" />;
      default:
        return <span className="text-sm font-bold text-muted-foreground">{step}</span>;
    }
  };

  return (
    <div className="flex gap-4">
      {/* Step indicator */}
      <div className="flex flex-col items-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={cn(
            'w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300',
            status === 'completed' && 'border-success bg-success/20',
            status === 'active' && 'border-primary bg-primary/20 shadow-cyber',
            status === 'failed' && 'border-destructive bg-destructive/20',
            status === 'pending' && 'border-muted bg-muted'
          )}
        >
          {getStatusIcon()}
        </motion.div>
        {!isLast && (
          <div className={cn(
            'w-0.5 h-12 transition-all duration-500',
            status === 'completed' ? 'bg-success' : 'bg-muted'
          )} />
        )}
      </div>

      {/* Step content */}
      <div className="flex-1 pb-8">
        <motion.div
          initial={{ x: -10, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className={cn(
              'text-muted-foreground',
              status === 'active' && 'text-primary',
              status === 'completed' && 'text-success'
            )}>
              {icon}
            </span>
            <h3 className={cn(
              'font-display text-sm uppercase tracking-wider',
              status === 'pending' && 'text-muted-foreground',
              status === 'active' && 'text-foreground',
              status === 'completed' && 'text-success',
              status === 'failed' && 'text-destructive'
            )}>
              {title}
            </h3>
          </div>
          <p className="text-sm text-muted-foreground">
            {description}
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default SecurityStep;
