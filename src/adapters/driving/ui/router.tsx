import { createBrowserRouter } from 'react-router';
import { Root } from './Root';
import { AccountScreen } from './screens/AccountScreen';
import { ErrorScreen } from './screens/ErrorScreen';
import { ConsentsScreen } from './screens/account/ConsentsScreen';
import { DetailsScreen } from './screens/account/DetailsScreen';
import { MyDataScreen } from './screens/account/MyDataScreen';
import { CodeCreatedScreen } from './screens/codes/CodeCreatedScreen';
import { CodeScreen } from './screens/codes/CodeScreen';
import { HistoryScreen } from './screens/history/HistoryScreen';
import { MessageScreen } from './screens/messages/MessageScreen';
import { MessagesScreen } from './screens/messages/MessagesScreen';
import { AddPersonScreen } from './screens/people/AddPersonScreen';
import { PeopleScreen } from './screens/people/PeopleScreen';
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
    errorElement: <ErrorScreen />,
    children: [
      { index: true, element: <TodayScreen /> },
      { path: 'salida/:id', element: <PickupScreen /> },
      { path: 'salida/:id/alerta', element: <PickupReportedScreen /> },
      { path: 'intento/:id', element: <AttemptScreen /> },
      { path: 'recordatorio/:id', element: <ReminderScreen /> },
      { path: 'historial', element: <HistoryScreen /> },
      { path: 'mensajes', element: <MessagesScreen /> },
      { path: 'mensajes/:id', element: <MessageScreen /> },
      { path: 'codigo', element: <CodeScreen /> },
      { path: 'codigo/:id', element: <CodeCreatedScreen /> },
      { path: 'quien-recoge', element: <PeopleScreen /> },
      { path: 'quien-recoge/agregar', element: <AddPersonScreen /> },
      { path: 'cuenta', element: <AccountScreen /> },
      { path: 'cuenta/datos', element: <DetailsScreen /> },
      { path: 'cuenta/mis-datos', element: <MyDataScreen /> },
      { path: 'cuenta/autorizaciones', element: <ConsentsScreen /> },
      { path: 'mi-rostro', element: <MyFaceScreen /> },
      { path: 'registrar-rostro', element: <RegisterFaceScreen /> },
      { path: '*', element: <TodayScreen /> },
    ],
  },
]);
