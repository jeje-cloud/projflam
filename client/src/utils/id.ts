import { v4 as uuidv4 } from 'uuid';

export const getUserId = (): string => {
  let id = localStorage.getItem('draw_user_id');
  if (!id) {
    id = uuidv4();
    localStorage.setItem('draw_user_id', id);
  }
  return id;
};
