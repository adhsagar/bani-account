import { createContext, useState, useEffect, useContext } from 'react';
import { HiOutlineEye, HiOutlineEyeOff } from 'react-icons/hi';

const VisibilityContext = createContext();

export function VisibilityProvider({ children }) {
  const [systemVisible, setSystemVisible] = useState(() => {
    const saved = localStorage.getItem('bes_system_visibility');
    return saved ? JSON.parse(saved) : false;
  });

  const [customersVisible, setCustomersVisible] = useState(() => {
    const saved = localStorage.getItem('bes_customers_visibility');
    return saved ? JSON.parse(saved) : true;
  });

  const [suppliersVisible, setSuppliersVisible] = useState(() => {
    const saved = localStorage.getItem('bes_suppliers_visibility');
    return saved ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    localStorage.setItem('bes_system_visibility', JSON.stringify(systemVisible));
    window.dispatchEvent(new CustomEvent('financialVisibilityChange', { detail: { type: 'system', isVisible: systemVisible } }));
  }, [systemVisible]);

  useEffect(() => {
    localStorage.setItem('bes_customers_visibility', JSON.stringify(customersVisible));
    window.dispatchEvent(new CustomEvent('financialVisibilityChange', { detail: { type: 'customers', isVisible: customersVisible } }));
  }, [customersVisible]);

  useEffect(() => {
    localStorage.setItem('bes_suppliers_visibility', JSON.stringify(suppliersVisible));
    window.dispatchEvent(new CustomEvent('financialVisibilityChange', { detail: { type: 'suppliers', isVisible: suppliersVisible } }));
  }, [suppliersVisible]);

  return (
    <VisibilityContext.Provider value={{
      systemVisible, setSystemVisible,
      customersVisible, setCustomersVisible,
      suppliersVisible, setSuppliersVisible,
    }}>
      {children}
    </VisibilityContext.Provider>
  );
}

export default function PrivacyToggle() {
  const context = useContext(VisibilityContext);

  if (!context) {
    return null;
  }

  const { systemVisible, setSystemVisible, customersVisible, setCustomersVisible, suppliersVisible, setSuppliersVisible } = context;

  return (
    <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
      <button
        onClick={() => setSystemVisible(!systemVisible)}
        className="privacy-toggle-btn"
        title={systemVisible ? 'Hide business summary' : 'Show business summary'}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: 'var(--space-2) var(--space-3)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--gray-300)',
          background: systemVisible ? 'var(--primary-50)' : 'var(--gray-50)',
          color: systemVisible ? 'var(--primary-600)' : 'var(--gray-600)',
          cursor: 'pointer',
          fontSize: '0.875rem',
          fontWeight: 500,
          transition: 'all 0.2s ease',
          textDecoration: 'none'
        }}
      >
        {systemVisible ? (
          <>
            <HiOutlineEye style={{ fontSize: '1rem' }} />
            System
          </>
        ) : (
          <>
            <HiOutlineEyeOff style={{ fontSize: '1rem' }} />
            System
          </>
        )}
      </button>

      <button
        onClick={() => setCustomersVisible(!customersVisible)}
        className="privacy-toggle-btn"
        title={customersVisible ? 'Hide customer amounts' : 'Show customer amounts'}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: 'var(--space-2) var(--space-3)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--gray-300)',
          background: customersVisible ? 'var(--success-50)' : 'var(--gray-50)',
          color: customersVisible ? 'var(--success-600)' : 'var(--gray-600)',
          cursor: 'pointer',
          fontSize: '0.875rem',
          fontWeight: 500,
          transition: 'all 0.2s ease',
          textDecoration: 'none'
        }}
      >
        {customersVisible ? (
          <>
            <HiOutlineEye style={{ fontSize: '1rem' }} />
            Customers
          </>
        ) : (
          <>
            <HiOutlineEyeOff style={{ fontSize: '1rem' }} />
            Customers
          </>
        )}
      </button>

      <button
        onClick={() => setSuppliersVisible(!suppliersVisible)}
        className="privacy-toggle-btn"
        title={suppliersVisible ? 'Hide supplier amounts' : 'Show supplier amounts'}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: 'var(--space-2) var(--space-3)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--gray-300)',
          background: suppliersVisible ? 'var(--warning-50)' : 'var(--gray-50)',
          color: suppliersVisible ? 'var(--warning-600)' : 'var(--gray-600)',
          cursor: 'pointer',
          fontSize: '0.875rem',
          fontWeight: 500,
          transition: 'all 0.2s ease',
          textDecoration: 'none'
        }}
      >
        {suppliersVisible ? (
          <>
            <HiOutlineEye style={{ fontSize: '1rem' }} />
            Suppliers
          </>
        ) : (
          <>
            <HiOutlineEyeOff style={{ fontSize: '1rem' }} />
            Suppliers
          </>
        )}
      </button>
    </div>
  );
}

export function useFinancialVisibility() {
  const context = useContext(VisibilityContext);

  if (!context) {
    return {
      systemVisible: JSON.parse(localStorage.getItem('bes_system_visibility') || 'false'),
      customersVisible: JSON.parse(localStorage.getItem('bes_customers_visibility') || 'true'),
      suppliersVisible: JSON.parse(localStorage.getItem('bes_suppliers_visibility') || 'true'),
    };
  }

  return {
    systemVisible: context.systemVisible,
    customersVisible: context.customersVisible,
    suppliersVisible: context.suppliersVisible,
  };
}

export function HiddenValue({ value, type, children }) {
  const { systemVisible, customersVisible, suppliersVisible } = useFinancialVisibility();

  let isVisible = false;
  if (type === 'system') isVisible = systemVisible;
  else if (type === 'customers') isVisible = customersVisible;
  else if (type === 'suppliers') isVisible = suppliersVisible;

  if (!isVisible) {
    return <span style={{ color: 'var(--gray-400)', fontWeight: 600, letterSpacing: '0.1em' }}>XXXX</span>;
  }
  return children || value;
}
