var builder = DistributedApplication.CreateBuilder(args);

builder.AddProject<Projects.wonderd3v_Web>("web");

builder.Build().Run();
