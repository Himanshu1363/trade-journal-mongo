
import React from 'react'
import { createRoot } from 'react-dom/client'
import AuthGate from './AuthGate.jsx'
import JournalClient from './main.jsx'

import './style.css'
import './cloud.css'
import './review.css'
import './login.css'

createRoot(document.getElementById('root')).render(
  <AuthGate>
    {signOut => <JournalClient signOut={signOut} />}
  </AuthGate>
)
