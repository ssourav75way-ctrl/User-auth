import express from 'express';
import cors from 'cors';
import { Userhandler } from './routes/userRoutes.js';
const app = express();
app.use(express.json());
app.use(cors());
app.use("/v1/user", Userhandler);
app.listen(1557, () => {
    console.log("Server is listening at 1557");
});
//# sourceMappingURL=index.js.map