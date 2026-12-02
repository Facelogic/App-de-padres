import { createBrowserRouter } from 'react-router';
import { Root } from './Root';
import { AccountScreen } from './screens/AccountScreen';
import { ComingSoonScreen } from './screens/ComingSoonScreen';
import { MyFaceScreen } from './screens/face/MyFaceScreen';
import { RegisterFaceScreen } from './screens/face/RegisterFaceScreen';
import { AttemptScreen } from './screens/today/AttemptScreen';
import { PickupReportedScreen } from './screens/today/PickupReportedScreen';
import { PickupScreen } from './screens/today/PickupScreen';
import { ReminderScreen } from './screens/today/ReminderScreen';
import { TodayScreen } from './screens/today/TodayScreen';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Root />,
    children: [
      { index: true, element: <TodayScreen /> },
      { path: 'salida/:id', element: <PickupScreen /> },
      { path: 'salida/:id/alerta', element: <PickupReportedScreen /> },
      { path: 'intento/:id', element: <AttemptScreen /> },
      { path: 'recordatorio/:id', element: <ReminderScreen /> },
      { path: 'historial', element: <ComingSoonScreen title="Historial" tab="/" back /> },
      {
        path: 'mensajes',
        element: <ComingSoonScreen title="Mensajes del colegio" tab="/mensajes" />,
      },
      { path: 'codigo', element: <ComingSoonScreen title="Código de recojo" tab="/codigo" /> },
      {
        path: 'quien-recoge',
        element: <ComingSoonScreen title="Quién puede recoger" tab="/quien-recoge" />,
      },
      { path: 'cuenta', element: <AccountScreen /> },
      { path: 'mi-rostro', element: <MyFaceScreen /> },
      { path: 'registrar-rostro', element: <RegisterFaceScreen /> },
      { path: '*', element: <TodayScreen /> },
    ],
  },
]);
